import { openStore } from './store.mjs';

export function createApp({ disk }) {
  async function answer({ method = 'GET', path, body = {} }) {
    const store = openStore(disk);
    const id = Number(path.match(/^\/notes\/(\d+)$/)?.[1]);

    if (method === 'GET' && path === '/notes') return { status: 200, body: await store.all() };

    if (method === 'POST' && path === '/notes') {
      if (!body.text?.trim()) return { status: 422, body: { message: 'A note needs a text' } };
      return { status: 201, body: await store.add(body) };
    }
    if (method === 'PUT' && id) {
      if (!body.text?.trim()) return { status: 422, body: { message: 'A note needs a text' } };
      const note = await store.change(id, body.text);
      if (note) return { status: 200, body: note };
    }
    if (method === 'DELETE' && id && (await store.remove(id))) return { status: 200, body: {} };

    return { status: 404, body: { message: 'There is no such note' } };
  }

  return {
    async handle(request) {
      try {
        return await answer(request);
      } catch {
        return { status: 500, body: { message: 'That did not work, please try again' } };
      }
    }
  };
}
