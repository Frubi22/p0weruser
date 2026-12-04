const KEY = "__p0weruserOriginalTitle";

// pr0.app setzt den Seitentitel auf die Tags des Posts ("tag1, tag2 - pr0.app").
// Module, die den Titel überschreiben, merken sich hier den Originaltitel.
export const rememberOriginalTitle = (title: string) => {
  (window as any)[KEY] = title;
};

export const getOriginalTitle = (): string =>
  ((window as any)[KEY] as string | undefined) ?? document.title;
