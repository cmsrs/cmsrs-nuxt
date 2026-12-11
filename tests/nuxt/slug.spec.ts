// tests/nuxt/slug.spec.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mountSuspended, registerEndpoint, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import SlugPage from '~/pages/[...slug].vue'

// Mock useRoute to return the path from the test
let mockRoutePath = '/en/cms/about/about-me'
mockNuxtImport('useRoute', () => {
  return () => ({
    get path() { return mockRoutePath }
  })
})

// Mock useRuntimeConfig
mockNuxtImport('useRuntimeConfig', () => {
  return () => ({
    public: {
      domain: '',
      apiBase: '/api/headless'
    },
    app: { baseURL: '/' }
  })
})

// Mock store with all necessary data
const mockStore = {
  initialized: true,
  defaultLang: 'en',
  currentLang: 'en',
  langs: ['en', 'pl'],
  menus: [
    {
      menu_name: { en: 'About', pl: 'O mnie' },
      pages: [
        {
          page_id: 7,
          url: {
            en: '/en/cms/about/about-me',
            pl: '/pl/cms/o-mnie/o-mnie'
          },
          short_title: { en: 'About me', pl: 'O mnie' },
          children: []
        },
        {
          page_id: 8,
          url: {
            en: '/en/cms/shop/books',
            pl: '/pl/cms/sklep/ksiazki'
          },
          short_title: { en: 'Shop', pl: 'Sklep' },
          children: []
        }
      ]
    }
  ],
  urlMap: {
    '/en/cms/about/about-me': 7,
    '/pl/cms/o-mnie/o-mnie': 7,
    '/en/cms/shop/books': 8,
    '/pl/cms/sklep/ksiazki': 8
  },
  pageUrls: {
    7: {
      en: '/en/cms/about/about-me',
      pl: '/pl/cms/o-mnie/o-mnie'
    }
  },
  init: vi.fn(),
  setCurrentLang: vi.fn((lang) => { mockStore.currentLang = lang }),
  fetchMenus: vi.fn(),
  buildUrlMap: vi.fn(),
}

vi.mock('~/stores/app', () => ({
  useAppStore: () => mockStore
}))

// Register page API endpoints
registerEndpoint('/api/headless/page/7/en', {
  handler: () => ({
    success: true,
    data: {
      id: 7,
      title: 'About me',
      content: '<p>This is the about me page.</p>',
      type: 'cms',
      images: []
    }
  })
})

registerEndpoint('/api/headless/page/7/pl', {
  handler: () => ({
    success: true,
    data: {
      id: 7,
      title: 'O mnie',
      content: '<p>To jest strona o mnie.</p>',
      type: 'cms',
      images: []
    }
  })
})

registerEndpoint('/api/headless/page/8/en', {
  handler: () => ({
    success: true,
    data: {
      id: 8,
      title: 'Shop',
      type: 'shop',
      content: ''
    }
  })
})

const productApiHandler = vi.fn((event: any) => {
  const requestUrl = event.node.req.url
  const query = new URL(requestUrl, 'http://localhost').searchParams
  const currentPage = Number(query.get('page') || 1)

  return {
    success: true,
    data: {
      products: [{
        id: 149 + currentPage,
        sku: 'DOC-PRODUCT-1',
        price: 125,
        price_description: '$1.25',
        product_name: currentPage === 1 ? 'Documented product' : 'Product on page 2',
        product_description: 'Product description',
        images: [],
        tags: []
      }],
      pagination: {
        current_page: currentPage,
        per_page: 1,
        total: 2,
        last_page: 2
      }
    }
  }
})

registerEndpoint('/api/headless/products/8/en', {
  handler: productApiHandler
})

describe('Slug page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockStore.currentLang = 'en'
  })

  it('renders the correct page for /en/cms/about/about-me', async () => {
    mockRoutePath = '/en/cms/about/about-me'
    const wrapper = await mountSuspended(SlugPage, {
      route: mockRoutePath
    })

    expect(mockStore.setCurrentLang).toHaveBeenCalledWith('en')
    expect(wrapper.html()).toContain('About me')
    expect(wrapper.html()).toContain('This is the about me page')
  })

  it('renders the correct page for /pl/cms/o-mnie/o-mnie', async () => {
    mockRoutePath = '/pl/cms/o-mnie/o-mnie'
    const wrapper = await mountSuspended(SlugPage, {
      route: mockRoutePath
    })

    expect(mockStore.setCurrentLang).toHaveBeenCalledWith('pl')
    expect(wrapper.html()).toContain('O mnie')
    expect(wrapper.html()).toContain('To jest strona o mnie')
  })

  it('fetches and renders products separately for a shop page', async () => {
    mockRoutePath = '/en/cms/shop/books'
    const wrapper = await mountSuspended(SlugPage, {
      route: mockRoutePath
    })

    expect(productApiHandler).toHaveBeenCalledOnce()
    const requestUrl = productApiHandler.mock.calls[0][0].node.req.url
    expect(new URL(requestUrl, 'http://localhost').searchParams.get('page')).toBe('1')
    expect(new URL(requestUrl, 'http://localhost').searchParams.get('sort_by')).toBe('created_at')
    expect(new URL(requestUrl, 'http://localhost').searchParams.get('sort_direction')).toBe('desc')
    expect(wrapper.html()).toContain('Documented product')
    expect(wrapper.html()).toContain('DOC-PRODUCT-1')
    expect(wrapper.html()).toContain('$1.25')
    expect(wrapper.html()).toContain('Product description')
    expect(wrapper.html()).toContain('Test Product')
    expect(wrapper.find('img').exists()).toBe(false)
  })

  it('does not request products for a regular page', async () => {
    mockRoutePath = '/en/cms/about/about-me'
    await mountSuspended(SlugPage, {
      route: mockRoutePath
    })

    expect(productApiHandler).not.toHaveBeenCalled()
  })

  it('requests the next product page and updates the pagination display', async () => {
    mockRoutePath = '/en/cms/shop/books'
    const wrapper = await mountSuspended(SlugPage, {
      route: mockRoutePath
    })

    await wrapper.findAll('.pagination button')[1].trigger('click')
    await flushPromises()

    expect(productApiHandler).toHaveBeenCalledTimes(2)
    const requestUrl = productApiHandler.mock.calls[1][0].node.req.url
    expect(new URL(requestUrl, 'http://localhost').searchParams.get('page')).toBe('2')
    expect(wrapper.html()).toContain('Product on page 2')
    expect(wrapper.html()).toContain('2 / 2')
  })

  it('requests products again with selected sort column and direction', async () => {
    mockRoutePath = '/en/cms/shop/books'
    const wrapper = await mountSuspended(SlugPage, {
      route: mockRoutePath
    })

    await wrapper.get('#product-sort-by').setValue('price')
    await flushPromises()
    await wrapper.get('#product-sort-direction').setValue('asc')
    await flushPromises()

    expect(productApiHandler).toHaveBeenCalledTimes(3)
    const sortColumnRequest = productApiHandler.mock.calls[1][0].node.req.url
    const sortDirectionRequest = productApiHandler.mock.calls[2][0].node.req.url
    expect(new URL(sortColumnRequest, 'http://localhost').searchParams.get('sort_by')).toBe('price')
    expect(new URL(sortDirectionRequest, 'http://localhost').searchParams.get('sort_direction')).toBe('asc')
    expect(new URL(sortDirectionRequest, 'http://localhost').searchParams.get('page')).toBe('1')
  })
})
