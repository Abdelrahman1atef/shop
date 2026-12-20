/** Placeholder REST paths for the future store pages API. */
export const storePagesEndpoints = {
  page: (id: string, language: string) =>
    "/store-pages/" + encodeURIComponent(id) + "?language=" + encodeURIComponent(language),
} as const;
