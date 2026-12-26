interface Env {
  API: Fetcher;
}

// Situs dibuka lewat pages.dev karena DNS sebagian jaringan membelokkan alamat workers.dev.
export const onRequest: PagesFunction<Env> = ({ request, env }) => env.API.fetch(request);
