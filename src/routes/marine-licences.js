import { getMarineLicencesController } from '#/controllers/get-marine-licences.js'
import { getMarineLicenceController } from '#/controllers/get-marine-licence.js'

export const marineLicences = [
  {
    method: 'GET',
    path: '/marine-licences',
    ...getMarineLicencesController
  },
  {
    method: 'GET',
    path: '/marine-licences/{applicationReference}',
    ...getMarineLicenceController
  }
]
