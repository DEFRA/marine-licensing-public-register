import Boom from '@hapi/boom'
import Joi from 'joi'

import { marineLicenceSchema } from '#/models/marine-licence.js'
import {
  findMarineLicence,
  isOpenForComments
} from '#/services/marine-licences.js'

export const getMarineLicenceController = {
  options: {
    tags: ['api', 'marine-licences'],
    description: 'Get a published marine licence application',
    notes:
      'Takes the reference with slashes replaced by hyphens, e.g. MLA-2026-10002. Returns 404 when no record matches, and 403 once the consultation has closed (after the closing day, London time) or when there is no valid closing date.',
    validate: {
      params: Joi.object({
        applicationReference: Joi.string()
          .pattern(/^MLA-\d{4}-\d{5}$/)
          .required()
      })
    },
    response: { status: { 200: marineLicenceSchema } }
  },
  handler: async (request, h) => {
    const marineLicence = await findMarineLicence(
      request.db,
      request.params.applicationReference.replaceAll('-', '/')
    )

    if (!marineLicence) {
      throw Boom.notFound('Marine licence not found')
    }

    if (!isOpenForComments(marineLicence.closingDate)) {
      throw Boom.forbidden('Consultation has closed')
    }

    return h.response(marineLicence)
  }
}
