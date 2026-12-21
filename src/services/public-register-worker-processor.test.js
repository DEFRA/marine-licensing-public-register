import { vi } from 'vitest'
import { processPublicRegisterMessage } from './public-register-worker-processor.js'
import { deletePublicRegisterMessage } from './public-register-sqs-client.js'
import { upsertApplicationSubmission } from './application-submissions.js'
import { addMarineLicence } from './marine-licences.js'
import {
  exemptionMessage,
  marineLicenceMessage
} from '#/public-register.fixture.js'

vi.mock('./public-register-sqs-client.js', () => ({
  deletePublicRegisterMessage: vi.fn()
}))

vi.mock('./application-submissions.js', () => ({
  upsertApplicationSubmission: vi.fn()
}))

vi.mock('./marine-licences.js', async (importOriginal) => ({
  ...(await importOriginal()),
  addMarineLicence: vi.fn()
}))

const sqsQueueName = 'marine_licensing_public_register'

const buildMessage = (body) => ({
  MessageId: 'msg-1',
  ReceiptHandle: 'receipt-1',
  Body: typeof body === 'string' ? body : JSON.stringify(body)
})

describe('processPublicRegisterMessage', () => {
  const buildServer = () => ({
    db: {},
    logger: { info: vi.fn(), error: vi.fn() }
  })

  it('upserts a well-formed message and deletes it from the queue', async () => {
    const server = buildServer()
    const message = buildMessage(exemptionMessage)

    await processPublicRegisterMessage(server, message)

    expect(server.logger.info).toHaveBeenCalledWith(
      {
        event: {
          action: 'public-register-message-received',
          reference: exemptionMessage.applicationId
        }
      },
      'Received public register message for EXE/2026/00012'
    )
    expect(upsertApplicationSubmission).toHaveBeenCalledWith(
      server.db,
      exemptionMessage
    )
    expect(addMarineLicence).not.toHaveBeenCalled()
    expect(deletePublicRegisterMessage).toHaveBeenCalledWith(
      sqsQueueName,
      'receipt-1'
    )
  })

  it('adds a marine licence message into the marine licence register', async () => {
    const server = buildServer()
    await processPublicRegisterMessage(
      server,
      buildMessage(marineLicenceMessage)
    )

    expect(server.logger.info).toHaveBeenCalledWith(
      {
        event: {
          action: 'public-register-message-received',
          reference: marineLicenceMessage.recordId
        }
      },
      'Received public register message for MLA/2026/10002'
    )
    expect(addMarineLicence).toHaveBeenCalledWith(
      server.db,
      marineLicenceMessage
    )
    expect(upsertApplicationSubmission).not.toHaveBeenCalled()
    expect(deletePublicRegisterMessage).toHaveBeenCalledWith(
      sqsQueueName,
      'receipt-1'
    )
  })

  it('unwraps an SNS notification envelope before upserting', async () => {
    const server = buildServer()
    const message = buildMessage({
      Type: 'Notification',
      Message: JSON.stringify(exemptionMessage)
    })

    await processPublicRegisterMessage(server, message)

    expect(upsertApplicationSubmission).toHaveBeenCalledWith(
      server.db,
      exemptionMessage
    )
    expect(deletePublicRegisterMessage).toHaveBeenCalledWith(
      sqsQueueName,
      'receipt-1'
    )
  })

  it('logs and deletes a malformed message without upserting', async () => {
    const server = buildServer()

    await processPublicRegisterMessage(server, buildMessage('not json'))

    expect(server.logger.error).toHaveBeenCalled()
    expect(upsertApplicationSubmission).not.toHaveBeenCalled()
    expect(deletePublicRegisterMessage).toHaveBeenCalledWith(
      sqsQueueName,
      'receipt-1'
    )
  })

  it('does not delete the message when a required field is missing so SQS can dead-letter it', async () => {
    const server = buildServer()
    const withoutId = {
      applicationType: exemptionMessage.applicationType,
      eventType: exemptionMessage.eventType,
      applicationReference: exemptionMessage.applicationReference
    }

    await expect(
      processPublicRegisterMessage(server, buildMessage(withoutId))
    ).rejects.toThrow(
      'Public register message is missing required field applicationId'
    )

    expect(upsertApplicationSubmission).not.toHaveBeenCalled()
    expect(deletePublicRegisterMessage).not.toHaveBeenCalled()
  })

  it('rejects a marine licence message missing a record field', async () => {
    const server = buildServer()
    const { recordId, ...withoutId } = marineLicenceMessage

    await expect(
      processPublicRegisterMessage(server, buildMessage(withoutId))
    ).rejects.toThrow(
      'Public register message is missing required field recordId'
    )

    expect(addMarineLicence).not.toHaveBeenCalled()
    expect(deletePublicRegisterMessage).not.toHaveBeenCalled()
  })

  it('upserts required fields only when optional fields are absent', async () => {
    const server = buildServer()
    const requiredOnly = {
      applicationType: exemptionMessage.applicationType,
      eventType: exemptionMessage.eventType,
      applicationId: exemptionMessage.applicationId,
      applicationReference: exemptionMessage.applicationReference
    }

    await processPublicRegisterMessage(server, buildMessage(requiredOnly))

    expect(upsertApplicationSubmission).toHaveBeenCalledWith(
      server.db,
      requiredOnly
    )
    expect(deletePublicRegisterMessage).toHaveBeenCalledWith(
      sqsQueueName,
      'receipt-1'
    )
  })

  it('omits blank optional fields and empty marine plan area values', async () => {
    const server = buildServer()
    const withBlanks = {
      applicationType: exemptionMessage.applicationType,
      eventType: exemptionMessage.eventType,
      applicationId: exemptionMessage.applicationId,
      applicationReference: exemptionMessage.applicationReference,
      projectName: '   ',
      marinePlanAreas: ['South', '', '  ', 'North'],
      dateSubmitted: '',
      status: ' '
    }

    await processPublicRegisterMessage(server, buildMessage(withBlanks))

    expect(upsertApplicationSubmission).toHaveBeenCalledWith(server.db, {
      applicationType: exemptionMessage.applicationType,
      eventType: exemptionMessage.eventType,
      applicationId: exemptionMessage.applicationId,
      applicationReference: exemptionMessage.applicationReference,
      marinePlanAreas: ['South', 'North']
    })
  })

  it('does not delete the message when upsert fails so SQS can retry then dead-letter it', async () => {
    const server = buildServer()
    vi.mocked(upsertApplicationSubmission).mockRejectedValueOnce(
      new Error('mongo unavailable')
    )

    await expect(
      processPublicRegisterMessage(server, buildMessage(exemptionMessage))
    ).rejects.toThrow('mongo unavailable')

    expect(deletePublicRegisterMessage).not.toHaveBeenCalled()
  })
})
