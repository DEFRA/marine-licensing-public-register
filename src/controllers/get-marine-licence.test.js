import {
  MARINE_LICENCES_COLLECTION,
  addMarineLicence
} from '#/services/marine-licences.js'
import { marineLicenceMessage } from '#/public-register.fixture.js'

describe('GET /marine-licences/{applicationReference}', () => {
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
    // 23:30 on 21 Dec 2026, London time
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-21T23:30:00.000Z'))
    await server.db.collection(MARINE_LICENCES_COLLECTION).deleteMany({})
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  afterAll(async () => {
    await server.stop({ timeout: 1000 })
  })

  const get = (applicationReference) =>
    server.inject({
      method: 'GET',
      url: `/marine-licences/${applicationReference}`
    })

  test('returns the licence list fields for a hyphenated reference', async () => {
    await addMarineLicence(server.db, {
      ...marineLicenceMessage,
      recordReference: 'MLA/2026/10002'
    })
    await addMarineLicence(server.db, {
      ...marineLicenceMessage,
      recordId: 'other',
      recordReference: 'MLA/2026/10003'
    })

    const { statusCode, result } = await get('MLA-2026-10002')
    const { eventType, sourceUpdatedAt, ...listFields } = marineLicenceMessage

    expect(statusCode).toBe(200)
    expect(result).toEqual({
      ...listFields,
      recordReference: 'MLA/2026/10002',
      isOpenForComments: true
    })
  })

  test.each([
    ['future', '2026-12-22T00:00:00.000Z', true],
    ['today', '2026-12-21T00:00:00.000Z', true],
    ['past', '2026-12-20T00:00:00.000Z', false],
    ['null', null, false],
    ['invalid', 'not a date', false]
  ])(
    'a %s closing date returns 200 with isOpenForComments %s',
    async (_label, closingDate, expected) => {
      await addMarineLicence(server.db, {
        ...marineLicenceMessage,
        closingDate
      })

      const { statusCode, result } = await get('MLA-2026-10002')

      expect(statusCode).toBe(200)
      expect(result.isOpenForComments).toBe(expected)
    }
  )

  test('a missing closing date returns 200 with isOpenForComments false', async () => {
    const { closingDate, ...withoutClosingDate } = marineLicenceMessage
    await addMarineLicence(server.db, withoutClosingDate)

    const { statusCode, result } = await get('MLA-2026-10002')

    expect(statusCode).toBe(200)
    expect(result.isOpenForComments).toBe(false)
  })

  test('returns 404 when no licence has the reference', async () => {
    const { statusCode, result } = await get('MLA-2026-99999')

    expect(statusCode).toBe(404)
    expect(result.message).toBe('Marine licence not found')
  })

  test.each(['MLA-2026-1000', 'EXE-2026-10002', 'MLA/2026/10002', 'nope'])(
    'rejects a malformed reference %s',
    async (applicationReference) => {
      expect(
        (await get(encodeURIComponent(applicationReference))).statusCode
      ).toBe(400)
    }
  )
})
