// Worker部署详解 · 芜湖
export default {
  fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/' || pathname === '/healthz') {
      return Response.json({ok: true, project: 'Worker部署详解', author: '芜湖', runtime: 'docker'});
    }
    return new Response('Not Found', {status: 404});
  },
};
