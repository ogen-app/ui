/**
 * The English catalogue's shape, plus the plural forms a language needs and
 * English does not have.
 *
 * English and Spanish have two forms, so every count-bearing entry is a
 * `_one` / `_other` pair. Ukrainian has four — `one` (1, 21, 31…), `few`
 * (2–4, 22–24…), `many` (0, 5–20, 25–30…) and `other` (fractions) — and
 * i18next picks among them with `Intl.PluralRules`. A Ukrainian file typed
 * as plain `Translation` would refuse `_few` and `_many` as excess keys, and
 * one typed loosely would let a missing `_many` fall back to English for
 * "5 posts". This type requires every form beside each `_one`, so a pair
 * added to English without them is a compile error in that locale's file.
 */
export type WithPluralForms<T, Form extends string> = {
  [K in keyof T]: T[K] extends string ? string : WithPluralForms<T[K], Form>
} & {
  [
    K in keyof T as K extends `${infer Base}_one` ? `${Base}_${Form}` : never
  ]: string
}
