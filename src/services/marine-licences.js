export const MARINE_LICENCES_COLLECTION = 'public-register'

export const MARINE_LICENCE_RECORD_TYPE = 'marine-licence'

export const SORT_OPTIONS = {
  closingDate: { field: 'closingDate', direction: 1 },
  recentlyPublished: { field: 'publishedDate', direction: -1 }
}

export const DEFAULT_SORT = 'closingDate'

const listProjection = {
  _id: 0,
  recordId: 1,
  recordType: 1,
  recordReference: 1,
  projectName: 1,
  marinePlanAreas: 1,
  activities: 1,
  closingDate: 1,
  publishedDate: 1
}

export const buildMarineLicenceRecord = ({
  recordType,
  eventType,
  recordId,
  recordReference,
  projectName,
  marinePlanAreas,
  activities,
  closingDate,
  publishedDate,
  sourceUpdatedAt
}) => ({
  recordType,
  eventType,
  recordId,
  recordReference,
  projectName,
  marinePlanAreas,
  activities,
  closingDate,
  publishedDate,
  sourceUpdatedAt
})

export const addMarineLicence = async (db, record) => {
  await db
    .collection(MARINE_LICENCES_COLLECTION)
    .replaceOne(
      { recordReference: record.recordReference },
      { ...record, updatedAt: new Date() },
      { upsert: true }
    )
}

// Sort missing days last
const toLondonDay = (field, direction) => ({
  $dateToString: {
    format: '%Y-%m-%d',
    date: {
      $convert: { input: `$${field}`, to: 'date', onError: null, onNull: null }
    },
    timezone: 'Europe/London',
    onNull: direction === 1 ? '9999-12-31' : null
  }
})

export const findAllMarineLicences = async (db, sort = DEFAULT_SORT) => {
  const { field, direction } = SORT_OPTIONS[sort]

  return db
    .collection(MARINE_LICENCES_COLLECTION)
    .aggregate([
      { $addFields: { sortDay: toLondonDay(field, direction) } },
      { $sort: { sortDay: direction, recordReference: 1 } },
      { $project: listProjection }
    ])
    .toArray()
}

const londonDay = (date) =>
  date.toLocaleDateString('en-CA', { timeZone: 'Europe/London' })

// Open up to and including the closing day, London time
export const isOpenForComments = (closingDate, now = new Date()) => {
  const closing = new Date(closingDate ?? NaN)

  return (
    !Number.isNaN(closing.getTime()) && londonDay(closing) >= londonDay(now)
  )
}

export const findMarineLicence = (db, recordReference) =>
  db
    .collection(MARINE_LICENCES_COLLECTION)
    .findOne({ recordReference }, { projection: listProjection })
