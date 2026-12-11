import en from '../locales/en.json'
import pl from '../locales/pl.json'

const messages: Record<string, typeof en> = { en, pl }

export const useTranslations = () => {
  const store = useAppStore()

  return (key: keyof typeof en) => {
    const locale = messages[store.currentLang] ?? messages[store.defaultLang] ?? en
    return locale[key]
  }

}
