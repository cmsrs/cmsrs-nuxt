<script setup lang="ts">

const store = useAppStore()
const config = useRuntimeConfig()
const route = useRoute()

// Pobierz język z URL
const currentUrl = route.path
const firstSegment = route.path.split('/')[1] || ''

let langFromUrl = store.defaultLang

if (firstSegment && store.langs.includes(firstSegment)) {
  langFromUrl = firstSegment
}

await store.setCurrentLang(langFromUrl)

// 5. Sprawdź, czy to strona główna
const isHome =
  currentUrl === '/' || store.langs.some(lang => currentUrl === `/${lang}`)

// Znajdź pageId
const normalisedUrl = currentUrl.replace(/\/$/, '') || '/'
const pageId = store.urlMap[normalisedUrl] || null


if (!isHome && !pageId) {
  console.warn('Nie znaleziono page_id dla URL:', currentUrl, store.menus)
  throw createError({ statusCode: 404, message: 'Page not found' })
}

// 6. Pobranie danych strony
let page = null
const products = ref<any[]>([])
const productsError = ref('')
const productPage = ref(1)
const productSortBy = ref('created_at')
const productSortDirection = ref<'asc' | 'desc'>('desc')
const productPagination = ref({
  current_page: 1,
  last_page: 1,
  per_page: 12,
  total: 0
})

const loadProducts = async () => {
  const query = new URLSearchParams({
    page: String(productPage.value),
    sort_by: productSortBy.value,
    sort_direction: productSortDirection.value
  })

  try {
    const productsResponse: any = await $fetch(
      `${config.public.apiBase}/products/${pageId}/${store.currentLang}?${query.toString()}`
    )
    if (!productsResponse?.success) throw new Error('Failed to fetch products')

    products.value = productsResponse.data?.products ?? []
    productPagination.value = productsResponse.data?.pagination ?? productPagination.value
    productsError.value = ''
  } catch {
    products.value = []
    productsError.value = 'Error: Failed to fetch products'
  }
}

const changeProductSort = async () => {
  productPage.value = 1
  await loadProducts()
}

const changeProductPage = async (pageNumber: number) => {
  if (pageNumber < 1 || pageNumber > productPagination.value.last_page) return
  productPage.value = pageNumber
  await loadProducts()
}

if (!isHome && pageId) {
  const pageResponse: any = await $fetch(`${config.public.apiBase}/page/${pageId}/${store.currentLang}`)
  if (!pageResponse?.success) throw createError({ statusCode: 404 })
  page = pageResponse.data

  if (page.type === 'shop') {
    await loadProducts()
  }

  const pageUrl = store.pageUrls[pageId]
  useHead({
    title: page.title,
    meta: [
      {
        name: 'description',
        content: page.description || page.title
      }
    ],
    link: [
      {
        rel: 'canonical',
        href: config.public.domain + (pageUrl?.[store.currentLang])
      },
      ...(store.langs.length > 1
        ? store.langs.map(lang => ({
            rel: 'alternate',
            hreflang: lang,
            href: config.public.domain + (pageUrl?.[lang])
          }))
        : [])
    ]  
  })

}

// Komunikat productTestInfo w zależności od języka
const productTestInfo = computed(() => {
  return store.currentLang === 'pl'
    ? 'Produkt testowy'
    : 'Test Product'
})


// Dane formularza kontaktowego (tylko dla stron kontaktowych)
const email = ref('')
const message = ref('')
const emailErr = ref('')
const messageErr = ref('')
const messageInfo = ref('')

const contact = async (event: Event) => {
  event.preventDefault()
  emailErr.value = ''
  messageErr.value = ''
  messageInfo.value = ''

  if (!email.value) {
    emailErr.value = 'Email is required'
    return
  }
  if (!message.value) {
    messageErr.value = 'Message is required'
    return
  }

  try {
    await $fetch(`${config.public.domain}/api/contact/${store.defaultLang}`, {
      method: 'POST',
      body: { email: email.value, message: message.value, pageId: page!.id }
    })
    messageInfo.value = 'Message sent successfully'
    email.value = ''
    message.value = ''
  } catch (error) {
    messageInfo.value = "We're sorry, but this action is not available in the demo version."
  }
}
</script>

<style scoped>
.product-test {
  color: rgb(255, 80, 80);
  font-weight: bold;
}
</style>


<template>
  <div>
    <!-- Strona główna (dla /pl, /en jeśli brak prefiksu itp.) -->
    <HomePage v-if="isHome" />

    <!-- Zwykłe strony -->
    <div v-else>
      <h1 class="mb-3">{{ page.title }}</h1>

      <!-- Strona kontaktowa -->
      <div v-if="page.type === 'contact'" class="row">
        <div class="col-md-8 col-lg-6">
          <form @submit="contact">
            <div class="mb-4">
              <input
                v-model="email"
                type="email"
                placeholder="Your email"
                class="form-control form-control-lg"
              />
              <span v-if="emailErr" class="text-red-500 text-sm">{{ emailErr }}</span>
            </div>
            <div class="mb-4">
              <textarea
                v-model="message"
                placeholder="Your message"
                rows="8"
                class="form-control form-control-lg"
              ></textarea>
              <span v-if="messageErr" class="text-red-500 text-sm">{{ messageErr }}</span>
            </div>
            
            <div v-if="messageInfo" class="mb-4 alert alert-danger" role="alert">{{ messageInfo }}</div>
            <div class="text-left">
              <button type="submit" class="btn btn-secondary btn-lg mt-4">
                Send
              </button>
            </div>
            
          </form>
        </div>
      </div>

      <!-- Strona sklepu -->
      <div v-else-if="page.type === 'shop'">
        <div class="row mb-4 align-items-end">
          <div class="col-sm-5 col-md-4">
            <label for="product-sort-by" class="form-label">Sortuj według</label>
            <select
              id="product-sort-by"
              v-model="productSortBy"
              class="form-select"
              @change="changeProductSort"
            >
              <option value="created_at">Data utworzenia</option>
              <option value="updated_at">Data aktualizacji</option>
              <option value="name">Nazwa</option>
              <option value="price">Cena</option>
            </select>
          </div>
          <div class="col-sm-5 col-md-4">
            <label for="product-sort-direction" class="form-label">Kierunek sortowania</label>
            <select
              id="product-sort-direction"
              v-model="productSortDirection"
              class="form-select"
              @change="changeProductSort"
            >
              <option value="asc">Rosnąco</option>
              <option value="desc">Malejąco</option>
            </select>
          </div>
        </div>

        <p v-if="productsError" class="alert alert-danger" role="alert">{{ productsError }}</p>
        <div class="row">
          <div v-for="product in products" :key="product.id" class="col-md-6 mb-5">
            <div class="row">
              <div class="col">
                  <img
                    v-if="product.images?.[0]?.fs?.medium"
                    class="m-3" 
                    :src="`${config.public.domain}${product.images[0].fs.medium}`"
                    :alt="product.images[0].alt || product.product_name"
                  />
                <ul class="ms-3 list-unstyled">
                  <li class="product-test">{{ productTestInfo }}</li>                  
                  <li>{{ product.product_name }}</li>
                  <li v-if="product.sku">Sku: {{ product.sku }}</li>
                  <li>Cena: {{ product.price_description }}</li>
                  <li v-if="product.product_description">{{ product.product_description }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <nav v-if="productPagination.last_page > 1" aria-label="Product pagination">
          <ul class="pagination">
            <li class="page-item" :class="{ disabled: productPagination.current_page <= 1 }">
              <button
                class="page-link"
                type="button"
                :disabled="productPagination.current_page <= 1"
                @click="changeProductPage(productPagination.current_page - 1)"
              >
                Previous
              </button>
            </li>
            <li class="page-item disabled">
              <span class="page-link">{{ productPagination.current_page }} / {{ productPagination.last_page }}</span>
            </li>
            <li class="page-item" :class="{ disabled: productPagination.current_page >= productPagination.last_page }">
              <button
                class="page-link"
                type="button"
                :disabled="productPagination.current_page >= productPagination.last_page"
                @click="changeProductPage(productPagination.current_page + 1)"
              >
                Next
              </button>
            </li>
          </ul>
        </nav>
      </div>

      <!-- Zwykła strona z treścią i obrazkami -->
      <div v-else>
        <div v-html="page.content"></div>
        <div v-if="page.images" class="images-gallery mt-6">
          <img
            v-for="image in page.images"
            :key="image.id"
            :src="`${config.public.domain}${image.fs.medium}`"
            :alt="(store.defaultLang && image.alt[store.defaultLang]) || image.name"
            class="mt-4 me-4"
          />
        </div>
      </div>
    </div>
  </div>
</template>
