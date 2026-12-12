# Params and query

## Route params

```ts
import { useParams } from 'wouter-vue'

// route `/users/:id/posts/:post`, URL `/users/7/posts/42`
const params = useParams()
params.value // { id: '7', post: '42' }
```

`useParams()` returns a ref. Inside a `<Route>` it gives that route's params, and elsewhere the params of the page that `<View>` renders. Values are always strings.

## Match a pattern anywhere

`useMatch` checks one pattern against the current path, without a route table:

```ts
import { useMatch } from 'wouter-vue'

const match = useMatch('/projects/:id')
// match.value is { id: '3' } on /projects/3, and null on other pages
```

The pattern can also be a getter, to follow a prop: `useMatch(() => props.pattern)`.

## Query string

```ts
import { useSearchParams } from 'wouter-vue'

const [query, setQuery] = useSearchParams()

query.value.get('page') // '2' on /list?page=2

setQuery({ page: '3', sort: 'name' }) // → /list?page=3&sort=name
setQuery({}, { replace: true }) // → /list
```

`query` is a ref to a [`URLSearchParams`](https://developer.mozilla.org/docs/Web/API/URLSearchParams). `setQuery` takes anything `URLSearchParams` accepts, and keeps the current path.

The raw string, without `?`, is available too:

```ts
import { useSearch } from 'wouter-vue'

const search = useSearch() // search.value: 'page=2&sort=name'
```

## Current path

```ts
import { useLocation } from 'wouter-vue'

const [path, navigate] = useLocation()
```

`path` is relative to the router base and has no query string.

## The router itself

`useRouter()` returns the router installed with `app.use(router)`. It is handy for the full match:

```ts
import { useRouter } from 'wouter-vue'

const router = useRouter()

router.match.value?.params // params of the current page
router.match.value?.chain // matched records, from the outer layout to the page
router.resolve('/users/7') // match any path without navigating
```

Records keep your own fields, so `chain` is how you build breadcrumbs or page titles:

```ts
const titles = computed(() => router.match.value?.chain.map((r) => r.title) ?? [])
```
