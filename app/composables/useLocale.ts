// app/composables/useLocale.ts
export const useLocale = () => {
  const route = useRoute()
  const store = useAppStore()

  const switchLocalePath = (locale: string): string => {
    const currentPath = route.path

    if(! store.langs.includes(locale)) {
      console.warn(`[useLocale] No locale found for ${locale}`)
      return '/'
    }
    const pathParts = currentPath.split('/').filter(Boolean)
    const firstSegment = pathParts[0] || ''
    

    // main page
    const isHome = currentPath === '/'
    const isRoot = pathParts.length === 0 || 
                   (pathParts.length === 1 && store.langs.includes(firstSegment))

    if (isHome || isRoot) {
      return locale === store.defaultLang ? '/' : `/${locale}`
    }

    //  search page_id base on current URL
    const pageId = store.urlMap[currentPath]
    if (pageId && store.pageUrls[pageId]?.[locale]) {
      return store.pageUrls[pageId][locale]
    }

    console.warn(`[useLocale] lack of URL for page ${pageId} in language ${locale}`)
    return '/'
  }

  return { switchLocalePath }
}