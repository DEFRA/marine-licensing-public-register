export const MARINE_LICENCES_COLLECTION = 'public-register'

export const MARINE_LICENCE_APPLICATION_TYPE = 'marine-licence'

export const SORT_OPTIONS = {
  closingDate: { field: 'closingDate', direction: 1 },
  recentlyPublished: { field: 'publishedDate', direction: -1 }
}

export const DEFAULT_SORT = 'closingDate'

const listProjection = {
  _id: 0,
  applicationId: 1,
  applicationType: 1,
  applicationReference: 1,
  projectName: 1,
  marinePlanAreas: 1,
  activities: 1,
  closingDate: 1,
  publishedDate: 1
}

export const buildMarineLicenceRecord = ({
  applicationType,
  eventType,
  applicationId,
  applicationReference,
  projectName,
  marinePlanAreas,
  activities,
  closingDate,
  publishedDate
}) => ({
  applicationType,
  eventType,
  applicationId,
  applicationReference,
  projectName,
  marinePlanAreas,
  activities,
  closingDate,
  publishedDate
})

export const addMarineLicence = async (db, record) => {
  await db
    .collection(MARINE_LICENCES_COLLECTION)
    .replaceOne(
      { applicationReference: record.applicationReference },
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
      { $sort: { sortDay: direction, applicationReference: 1 } },
      { $project: listProjection }
    ])
    .toArray()
}
