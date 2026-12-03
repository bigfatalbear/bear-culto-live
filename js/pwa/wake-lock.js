export function createWakeLock(onMessage) {
  let sentinel = null;
  let active = false;

  async function acquire() {
    if (!navigator.wakeLock) {
      onMessage?.('Seu aparelho não permite manter a tela ligada automaticamente.');
      return false;
    }
    try {
      sentinel = await navigator.wakeLock.request('screen');
      active = true;
      sentinel.addEventListener('release', () => { active = false; });
      return true;
    } catch {
      active = false;
      onMessage?.('Seu aparelho não permite manter a tela ligada automaticamente.');
      return false;
    }
  }

  function release() {
    sentinel?.release().catch(() => {});
    sentinel = null;
    active = false;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && active === false && sentinel === null) acquire();
  });

  return { acquire, release, isActive: () => active };
}
