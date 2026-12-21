import Joi from 'joi'

import { marineLicenceSchema } from '#/models/marine-licence.js'
import {
  DEFAULT_SORT,
  SORT_OPTIONS,
  findAllMarineLicences
} from '#/services/marine-licences.js'

export const getMarineLicencesController = {
  options: {
    tags: ['api', 'marine-licences'],
    description: 'List published marine licence applications',
    notes: 'Returns all marine licences stored in the public register.',
    validate: {
      query: Joi.object({
        sort: Joi.string()
          .valid(...Object.keys(SORT_OPTIONS))
          .default(DEFAULT_SORT)
          .failover(DEFAULT_SORT)
      })
    },
    response: {
      status: {
        200: Joi.array().items(marineLicenceSchema).label('MarineLicenceList')
      }
    }
  },
  handler: async (request, h) =>
    h.response(await findAllMarineLicences(request.db, request.query.sort))
}
