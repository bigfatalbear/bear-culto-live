// Router mínimo por hash — sem framework, funciona offline.
const routes = new Map();

export function registerRoute(name, handler) { routes.set(name, handler); }

export function startRouter(defaultRoute = 'membro') {
  const resolve = () => {
    const name = (location.hash || '').replace('#', '') || defaultRoute;
    const handler = routes.get(name);
    if (handler) handler();
  };
  window.addEventListener('hashchange', resolve);
  resolve();
}

export function go(name) { location.hash = name; }
