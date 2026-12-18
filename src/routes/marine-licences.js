import Joi from 'joi'

import {
  DEFAULT_SORT,
  SORT_OPTIONS,
  findAllMarineLicences
} from '#/services/marine-licences.js'

const marineLicenceSchema = Joi.object({
  applicationId: Joi.string().required(),
  applicationType: Joi.string().required(),
  applicationReference: Joi.string().required(),
  projectName: Joi.string().allow(null).optional(),
  marinePlanAreas: Joi.array().items(Joi.string()).allow(null).optional(),
  activities: Joi.array().items(Joi.string()).allow(null).optional(),
  closingDate: Joi.string().allow(null).optional(),
  publishedDate: Joi.string().allow(null).optional()
}).label('MarineLicence')

export const marineLicences = [
  {
    method: 'GET',
    path: '/marine-licences',
    options: {
      tags: ['api', 'marine-licences'],
      description: 'List published marine licence applications',
      notes: 'Returns all marine licences stored in the public register.',
      validate: {
        query: Joi.object({
          sort: Joi.string()
            .valid(...Object.keys(SORT_OPTIONS))
            .default(DEFAULT_SORT)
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
]
