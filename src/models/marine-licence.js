import Joi from 'joi'

export const marineLicenceSchema = Joi.object({
  recordId: Joi.string().required(),
  recordType: Joi.string().required(),
  recordReference: Joi.string().required(),
  projectName: Joi.string().allow(null).optional(),
  marinePlanAreas: Joi.array().items(Joi.string()).allow(null).optional(),
  activities: Joi.array().items(Joi.string()).allow(null).optional(),
  closingDate: Joi.string().allow(null).optional(),
  publishedDate: Joi.string().allow(null).optional()
}).label('MarineLicence')
