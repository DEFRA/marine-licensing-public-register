import { config } from '#/config.js'
import { parseMessageBody } from '#/common/helpers/sqs/parse-message-body.js'
import { isNonEmptyString } from '#/common/helpers/is-non-empty-string.js'
import { deletePublicRegisterMessage } from '#/services/public-register-sqs-client.js'
import { upsertApplicationSubmission } from '#/services/application-submissions.js'
import {
  MARINE_LICENCE_RECORD_TYPE,
  buildMarineLicenceRecord,
  addMarineLicence
} from '#/services/marine-licences.js'

const discardMalformedMessage = 'Discarding malformed public register message'

const exemptionRequiredFields = [
  'applicationType',
  'eventType',
  'applicationId',
  'applicationReference'
]

const marineLicenceRequiredFields = [
  'recordType',
  'eventType',
  'recordId',
  'recordReference',
  'sourceUpdatedAt'
]

const buildRecordFromMessage = (body) => {
  const record = {
    applicationType: body.applicationType,
    eventType: body.eventType,
    applicationId: body.applicationId,
    applicationReference: body.applicationReference
  }

  if (isNonEmptyString(body.projectName)) {
    record.projectName = body.projectName
  }

  if (Array.isArray(body.marinePlanAreas)) {
    record.marinePlanAreas = body.marinePlanAreas.filter((area) =>
      isNonEmptyString(area)
    )
  }

  if (isNonEmptyString(body.dateSubmitted)) {
    record.dateSubmitted = body.dateSubmitted
  }

  if (isNonEmptyString(body.status)) {
    record.status = body.status
  }

  return record
}

export const processPublicRegisterMessage = async (server, message) => {
  const { db, logger } = server
  const { sqsQueueName } = config.get('publicRegister')

  const body = parseMessageBody(message, logger, discardMalformedMessage)

  if (!body) {
    await deletePublicRegisterMessage(sqsQueueName, message.ReceiptHandle)
    return
  }

  const isMarineLicence = body.recordType === MARINE_LICENCE_RECORD_TYPE
  const requiredFields = isMarineLicence
    ? marineLicenceRequiredFields
    : exemptionRequiredFields

  const missingField = requiredFields.find(
    (field) => !isNonEmptyString(body[field])
  )

  if (missingField) {
    throw new Error(
      `Public register message is missing required field ${missingField}`
    )
  }

  const record = isMarineLicence
    ? buildMarineLicenceRecord(body)
    : buildRecordFromMessage(body)

  logger.info(
    {
      event: {
        action: 'public-register-message-received',
        reference: isMarineLicence ? record.recordId : record.applicationId
      }
    },
    `Received public register message for ${isMarineLicence ? record.recordReference : record.applicationReference}`
  )

  if (isMarineLicence) {
    await addMarineLicence(db, record)
  } else {
    await upsertApplicationSubmission(db, record)
  }

  await deletePublicRegisterMessage(sqsQueueName, message.ReceiptHandle)
}
