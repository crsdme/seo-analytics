/* exported validateSchemaItem, summarizeSchema, highlightJson, formatSchemaAsScript, buildAllSchemasScript */

/**
 * Required and recommended properties per Schema.org type (Google Rich Results oriented).
 * An array entry inside `required` or `recommended` means "at least one of these fields".
 */
const SCHEMA_RULES = {
  Article: {
    required: ['headline', 'image', 'datePublished', 'author'],
    recommended: ['dateModified', 'publisher', 'description', 'mainEntityOfPage'],
  },
  NewsArticle: {
    required: ['headline', 'image', 'datePublished', 'author'],
    recommended: ['dateModified', 'publisher', 'description', 'mainEntityOfPage'],
  },
  BlogPosting: {
    required: ['headline', 'image', 'datePublished', 'author'],
    recommended: ['dateModified', 'publisher', 'description', 'mainEntityOfPage'],
  },
  TechArticle: {
    required: ['headline', 'image', 'datePublished', 'author'],
    recommended: ['dateModified', 'publisher', 'description', 'mainEntityOfPage'],
  },
  Product: {
    required: ['name', ['offers', 'review', 'aggregateRating']],
    recommended: ['image', 'description', 'brand', 'sku', 'offers', 'aggregateRating', 'review'],
  },
  Offer: {
    required: [['price', 'priceSpecification'], 'priceCurrency'],
    recommended: ['availability', 'url', 'priceValidUntil', 'itemCondition'],
  },
  AggregateOffer: {
    required: ['lowPrice', 'priceCurrency'],
    recommended: ['highPrice', 'offerCount', 'availability'],
  },
  AggregateRating: {
    required: ['ratingValue', ['ratingCount', 'reviewCount']],
    recommended: ['bestRating', 'worstRating'],
  },
  Review: {
    required: ['author', 'reviewRating'],
    recommended: ['itemReviewed', 'datePublished', 'reviewBody'],
  },
  FAQPage: {
    required: ['mainEntity'],
    recommended: [],
  },
  Question: {
    required: ['name', 'acceptedAnswer'],
    recommended: [],
  },
  BreadcrumbList: {
    required: ['itemListElement'],
    recommended: [],
  },
  Organization: {
    required: ['name', 'url'],
    recommended: ['logo', 'sameAs', 'contactPoint', 'address'],
  },
  Corporation: {
    required: ['name', 'url'],
    recommended: ['logo', 'sameAs', 'contactPoint'],
  },
  LocalBusiness: {
    required: ['name', 'address'],
    recommended: ['telephone', 'url', 'image', 'openingHoursSpecification', 'geo', 'priceRange'],
  },
  Restaurant: {
    required: ['name', 'address'],
    recommended: ['telephone', 'url', 'image', 'servesCuisine', 'openingHoursSpecification', 'priceRange'],
  },
  Store: {
    required: ['name', 'address'],
    recommended: ['telephone', 'url', 'image', 'openingHoursSpecification', 'priceRange'],
  },
  Hotel: {
    required: ['name', 'address'],
    recommended: ['telephone', 'url', 'image', 'priceRange', 'starRating'],
  },
  WebSite: {
    required: ['name', 'url'],
    recommended: ['potentialAction', 'publisher'],
  },
  WebPage: {
    required: ['name', 'url'],
    recommended: ['description', 'breadcrumb', 'isPartOf'],
  },
  HowTo: {
    required: ['name', 'step'],
    recommended: ['image', 'totalTime', 'estimatedCost', 'supply', 'tool'],
  },
  Event: {
    required: ['name', 'startDate', 'location'],
    recommended: ['endDate', 'description', 'image', 'offers', 'performer', 'organizer', 'eventStatus'],
  },
  Recipe: {
    required: ['name', 'image'],
    recommended: ['author', 'datePublished', 'description', 'prepTime', 'cookTime', 'totalTime', 'recipeIngredient', 'recipeInstructions', 'aggregateRating'],
  },
  VideoObject: {
    required: ['name', 'description', 'thumbnailUrl', 'uploadDate'],
    recommended: ['duration', 'contentUrl', 'embedUrl', 'interactionStatistic'],
  },
  Person: {
    required: ['name'],
    recommended: ['url', 'image', 'sameAs', 'jobTitle', 'worksFor'],
  },
  JobPosting: {
    required: ['title', 'description', 'datePosted', 'hiringOrganization', 'jobLocation'],
    recommended: ['validThrough', 'employmentType', 'baseSalary', 'applicantLocationRequirements'],
  },
  SoftwareApplication: {
    required: ['name', ['offers', 'aggregateRating']],
    recommended: ['applicationCategory', 'operatingSystem', 'offers', 'aggregateRating'],
  },
  Course: {
    required: ['name', 'description', 'provider'],
    recommended: ['offers', 'hasCourseInstance'],
  },
}

function hasFilledValue(val) {
  if (val == null) return false
  if (typeof val === 'string') return val.trim().length > 0
  if (Array.isArray(val)) return val.some(hasFilledValue)
  if (typeof val === 'object') {
    const keys = Object.keys(val).filter(k => !k.startsWith('@'))
    if (keys.length === 0) return Boolean(val['@id'])
    return keys.some(k => hasFilledValue(val[k]))
  }
  return true
}

function checkRuleSpec(data, spec) {
  if (Array.isArray(spec)) {
    const ok = spec.some(key => hasFilledValue(data[key]))
    return ok ? null : spec.join(' or ')
  }
  return hasFilledValue(data[spec]) ? null : spec
}

function validateSchemaItem(item) {
  if (item.parseError || !item.data) {
    return {
      status: 'error',
      parseError: item.parseError || 'Empty schema object',
      missingRequired: [],
      missingRecommended: [],
      filledKeys: [],
      hasRules: false,
    }
  }

  const data = item.data
  const filledKeys = Object.keys(data).filter(k => !k.startsWith('@') && hasFilledValue(data[k]))

  const matchedRules = (item.types || [])
    .map(t => SCHEMA_RULES[t])
    .filter(Boolean)

  if (matchedRules.length === 0) {
    return {
      status: 'ok',
      parseError: null,
      missingRequired: [],
      missingRecommended: [],
      filledKeys,
      hasRules: false,
    }
  }

  const reqSet = new Set()
  const recSet = new Set()
  matchedRules.forEach((rule) => {
    rule.required.forEach((spec) => {
      const miss = checkRuleSpec(data, spec)
      if (miss) reqSet.add(miss)
    })
    rule.recommended.forEach((spec) => {
      const miss = checkRuleSpec(data, spec)
      if (miss && !reqSet.has(miss)) recSet.add(miss)
    })
  })

  const missingRequired = Array.from(reqSet)
  const missingRecommended = Array.from(recSet)

  let status = 'ok'
  if (missingRequired.length > 0) status = 'error'
  else if (missingRecommended.length > 0) status = 'warn'

  return {
    status,
    parseError: null,
    missingRequired,
    missingRecommended,
    filledKeys,
    hasRules: true,
  }
}

function summarizeSchema(schema) {
  const items = schema?.items || []
  let errors = 0
  let warnings = 0
  let jsonLd = 0
  let microdata = 0
  let rdfa = 0

  items.forEach((item) => {
    if (item.format === 'json-ld') jsonLd += 1
    else if (item.format === 'microdata') microdata += 1
    else if (item.format === 'rdfa') rdfa += 1

    const v = validateSchemaItem(item)
    if (v.status === 'error') errors += 1
    else if (v.status === 'warn') warnings += 1
  })

  return {
    total: items.length,
    errors,
    warnings,
    byFormat: { jsonLd, microdata, rdfa },
  }
}

function escapeJsonHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function highlightJson(jsonStr) {
  const escaped = escapeJsonHtml(jsonStr)
  return escaped.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      let cls = 'tok-num'
      if (match.startsWith('"')) {
        cls = match.endsWith(':') ? 'tok-key' : 'tok-str'
      }
      else if (match === 'true' || match === 'false') {
        cls = 'tok-bool'
      }
      else if (match === 'null') {
        cls = 'tok-null'
      }
      return `<span class="${cls}">${match}</span>`
    },
  )
}

function formatSchemaAsScript(data) {
  const obj = data && typeof data === 'object'
    ? (data['@context'] ? data : { '@context': 'https://schema.org', ...data })
    : {}
  return `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2)}\n</script>`
}

function buildAllSchemasScript(schema) {
  const rawBlocks = schema?.rawJsonLdBlocks || []
  if (rawBlocks.length > 0) {
    return rawBlocks
      .map((raw) => {
        try {
          return `<script type="application/ld+json">\n${JSON.stringify(JSON.parse(raw), null, 2)}\n</script>`
        }
        catch {
          return `<script type="application/ld+json">\n${raw}\n</script>`
        }
      })
      .join('\n\n')
  }
  const items = (schema?.items || []).filter(i => i.data)
  if (items.length === 0) return ''
  return items.map(i => formatSchemaAsScript(i.data)).join('\n\n')
}
