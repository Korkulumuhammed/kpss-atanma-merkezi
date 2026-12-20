import type { AppState, GistSyncConfig } from '../types/kpss';

const GIST_FILENAME = 'kpss-atanma-merkezi-yedek.json';

export function exportStateAsJson(state: AppState): string {
  // Güvenlik: Gist token'ı asla dışa aktarılan veya buluta gönderilen yedeğe koymuyoruz!
  const safeCopy = {
    ...state,
    gistSync: {
      token: '',
      gistId: state.gistSync.gistId,
      sonEsitleme: new Date().toISOString(),
    },
  };
  return JSON.stringify(safeCopy, null, 2);
}

export function parseImportedState(jsonText: string): Partial<AppState> {
  const parsed = JSON.parse(jsonText) as Partial<AppState>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Geçersiz yedek dosyası formatı.');
  }
  return parsed;
}

/**
 * 0 TL PC <-> Telefon Senkronizasyonu: Kullanıcının kendi özel GitHub Gist'ine kaydeder.
 */
export async function pushStateToGist(
  state: AppState,
  config: GistSyncConfig
): Promise<{ gistId: string; sonEsitleme: string }> {
  if (!config.token.trim()) {
    throw new Error('GitHub Personal Access Token (gist yetkili) gereklidir.');
  }

  const content = exportStateAsJson(state);
  const isUpdate = Boolean(config.gistId.trim());
  const url = isUpdate
    ? `https://api.github.com/gists/${encodeURIComponent(config.gistId.trim())}`
    : 'https://api.github.com/gists';

  const res = await fetch(url, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${config.token.trim()}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      description: 'KPSS Atanma Merkezi — Kişisel PC/Telefon Senkronizasyon Yedeği',
      public: false,
      files: {
        [GIST_FILENAME]: { content },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub Gist kayıt hatası (${res.status}): ${errText.slice(0, 140)}`);
  }

  const data = (await res.json()) as { id: string };
  return {
    gistId: data.id,
    sonEsitleme: new Date().toISOString(),
  };
}

export async function pullStateFromGist(config: GistSyncConfig): Promise<Partial<AppState>> {
  if (!config.token.trim() || !config.gistId.trim()) {
    throw new Error('Gist üzerinden veri çekmek için Token ve Gist ID gereklidir.');
  }

  const res = await fetch(
    `https://api.github.com/gists/${encodeURIComponent(config.gistId.trim())}`,
    {
      headers: {
        Authorization: `Bearer ${config.token.trim()}`,
        Accept: 'application/vnd.github+json',
      },
    }
  );

  if (!res.ok) {
    throw new Error(`GitHub Gist okuma hatası (${res.status}). Token ve Gist ID bilgisini kontrol edin.`);
  }

  const data = (await res.json()) as {
    files?: Record<string, { content?: string }>;
  };

  const fileContent = data.files?.[GIST_FILENAME]?.content;
  if (!fileContent) {
    throw new Error(`Gist içinde "${GIST_FILENAME}" dosyası bulunamadı.`);
  }

  return parseImportedState(fileContent);
}
