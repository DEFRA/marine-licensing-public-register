import {
  MARINE_LICENCES_COLLECTION,
  buildMarineLicenceRecord,
  addMarineLicence
} from '#/services/marine-licences.js'
import {
  exemptionMessage,
  marineLicenceMessage
} from '#/public-register.fixture.js'

describe('GET /marine-licences', () => {
  let server

  beforeAll(async () => {
    const { createServer } = await import('#/server.js')

    server = await createServer()
    await server.initialize()
    await server.db
      .collection('mongo-locks')
      .createIndex({ action: 1 }, { unique: true })
  })

  beforeEach(async () => {
    await server.db.collection(MARINE_LICENCES_COLLECTION).deleteMany({})
  })

  afterAll(async () => {
    await server.stop({ timeout: 1000 })
  })

  const get = (query = '') =>
    server.inject({ method: 'GET', url: `/marine-licences${query}` })

  const ids = ({ result }) => result.map(({ recordId }) => recordId)

  test('returns an empty list when nothing is published', async () => {
    const { statusCode, result } = await get()

    expect(statusCode).toBe(200)
    expect(result).toEqual([])
  })

  test('sorts by closing date by default and by recently published when asked', async () => {
    await addMarineLicence(server.db, {
      ...marineLicenceMessage,
      recordId: 'older',
      recordReference: 'MLA/2026/10001',
      closingDate: '2026-12-18T00:00:00.000Z',
      publishedDate: '2026-12-01T09:00:00.000Z'
    })
    await addMarineLicence(server.db, {
      ...marineLicenceMessage,
      recordId: 'newer',
      recordReference: 'MLA/2026/10002',
      closingDate: '2026-12-30T00:00:00.000Z',
      publishedDate: '2026-12-10T09:00:00.000Z'
    })

    expect(ids(await get())).toEqual(['older', 'newer'])
    expect(ids(await get('?sort=recentlyPublished'))).toEqual([
      'newer',
      'older'
    ])
  })

  test('returns a licence with no closing date', async () => {
    await addMarineLicence(
      server.db,
      buildMarineLicenceRecord({ ...marineLicenceMessage, closingDate: null })
    )

    const { statusCode, result } = await get()

    expect(statusCode).toBe(200)
    expect(result[0].closingDate).toBeNull()
  })

  test('does not return exemption submissions', async () => {
    await server.db
      .collection('application-submissions')
      .insertOne({ ...exemptionMessage })

    expect((await get()).result).toEqual([])

    await server.db.collection('application-submissions').deleteMany({})
  })

  test('falls back to closing date for an unknown sort', async () => {
    await addMarineLicence(server.db, {
      ...marineLicenceMessage,
      recordId: 'later',
      recordReference: 'MLA/2026/10001',
      closingDate: '2026-12-30T00:00:00.000Z'
    })
    await addMarineLicence(server.db, {
      ...marineLicenceMessage,
      recordId: 'sooner',
      recordReference: 'MLA/2026/10002',
      closingDate: '2026-12-18T00:00:00.000Z'
    })

    const response = await get('?sort=nope')

    expect(response.statusCode).toBe(200)
    expect(ids(response)).toEqual(['sooner', 'later'])
  })
})
