const messages = import.meta.glob('../locales/*.json', {
  eager: true,
  import: 'default'
}) as Record<string, typeof import('../locales/en.json')>

export const useTranslations = () => {
  const store = useAppStore()

  return (key: keyof typeof import('../locales/en.json')) => {
    const locale =
      messages[`../locales/${store.currentLang}.json`] ??
      messages[`../locales/${store.defaultLang}.json`] ??
      messages['../locales/en.json']

    if (!locale) {
      throw new Error('No translation files found')
    }

    return locale[key]
  }
}