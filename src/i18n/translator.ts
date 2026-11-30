import type fr from "@/messages/fr.json";

export type Messages = typeof fr;

/** All dot-separated paths to string leaves, e.g. "auth.signIn". */
type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;
export type TranslationValues = Record<string, string | number>;
export type Translator = (key: MessageKey, values?: TranslationValues) => string;

export function createTranslator(messages: Messages): Translator {
  return (key, values) => {
    let node: unknown = messages;
    for (const part of key.split(".")) {
      node = (node as Record<string, unknown> | undefined)?.[part];
    }
    if (typeof node !== "string") {
      if (process.env.NODE_ENV !== "production") console.warn(`[i18n] missing message: ${key}`);
      return key;
    }
    if (!values) return node;
    return node.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in values ? String(values[name]) : match,
    );
  };
}
