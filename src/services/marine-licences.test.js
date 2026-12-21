import {
  MARINE_LICENCES_COLLECTION,
  buildMarineLicenceRecord,
  findAllMarineLicences,
  isOpenForComments,
  addMarineLicence
} from './marine-licences.js'
import { marineLicenceMessage } from '#/public-register.fixture.js'

describe('#buildMarineLicenceRecord', () => {
  test('keeps the marine licence list fields', () => {
    expect(
      buildMarineLicenceRecord({
        ...marineLicenceMessage,
        unexpected: 'dropped'
      })
    ).toEqual(marineLicenceMessage)
  })
})

describe('#isOpenForComments', () => {
  test('uses the London calendar day across midnight in summer time', () => {
    const now = new Date('2026-06-17T23:30:00.000Z')

    expect(isOpenForComments('2026-06-17T12:00:00.000Z', now)).toBe(false)
    expect(isOpenForComments('2026-06-17T23:00:00.000Z', now)).toBe(true)
  })
})

describe('marine licences collection', () => {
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

  const insert = (recordReference, fields = {}) =>
    addMarineLicence(server.db, {
      recordType: 'marine-licence',
      eventType: 'submitted',
      recordId: recordReference,
      recordReference,
      ...fields
    })

  const references = (marineLicences) =>
    marineLicences.map(({ recordReference }) => recordReference)

  test('overwrites an existing licence with the same recordReference', async () => {
    await insert('MLA/2026/10002', {
      projectName: 'Marine Draft',
      closingDate: '2026-12-29T00:00:00.000Z'
    })

    await insert('MLA/2026/10002', {
      recordId: 'another-id',
      projectName: 'Marine Draft renamed'
    })

    const stored = await server.db
      .collection(MARINE_LICENCES_COLLECTION)
      .find()
      .toArray()

    expect(stored).toHaveLength(1)
    expect(stored[0].recordId).toBe('another-id')
    expect(stored[0].projectName).toBe('Marine Draft renamed')
    expect(stored[0]).not.toHaveProperty('closingDate')
    expect(stored[0].updatedAt).toBeInstanceOf(Date)
  })

  test('returns the list fields only', async () => {
    await addMarineLicence(server.db, marineLicenceMessage)

    const { eventType, sourceUpdatedAt, ...listFields } = marineLicenceMessage

    expect(await findAllMarineLicences(server.db)).toEqual([listFields])
  })

  test('sorts by closing date soonest first, then reference within a day, with no closing date last', async () => {
    await insert('MLA/2026/10003', { closingDate: '2026-12-20T00:00:00.000Z' })
    await insert('MLA/2026/10001')
    await insert('MLA/2026/10004', { closingDate: '2026-12-18T00:00:00.000Z' })
    await insert('MLA/2026/10002', { closingDate: '2026-12-18T10:00:00.000Z' })

    expect(references(await findAllMarineLicences(server.db))).toEqual([
      'MLA/2026/10002',
      'MLA/2026/10004',
      'MLA/2026/10003',
      'MLA/2026/10001'
    ])
  })

  test('sorts by recently published newest first, then reference within a London day, with no published date last', async () => {
    await insert('MLA/2026/10001', {
      publishedDate: '2026-06-01T09:00:00.000Z'
    })
    await insert('MLA/2026/10009')
    await insert('MLA/2026/10006', {
      publishedDate: '2026-06-18T15:00:00.000Z'
    })
    // 23:30 UTC on 17 June is 00:30 on 18 June in London
    await insert('MLA/2026/10005', {
      publishedDate: '2026-06-17T23:30:00.000Z'
    })

    expect(
      references(await findAllMarineLicences(server.db, 'recentlyPublished'))
    ).toEqual([
      'MLA/2026/10005',
      'MLA/2026/10006',
      'MLA/2026/10001',
      'MLA/2026/10009'
    ])
  })
})
