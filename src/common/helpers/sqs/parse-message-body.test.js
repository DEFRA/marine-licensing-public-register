import {
  parseMessageBody,
  unwrapSnsNotification
} from './parse-message-body.js'
import { exemptionMessage } from '#/public-register.fixture.js'

describe('parseMessageBody', () => {
  const buildLogger = () => ({ error: vi.fn() })
  const discardMessage = 'Discarding malformed message'

  it('should return the parsed body when the JSON is valid', () => {
    const logger = buildLogger()
    const message = { Body: JSON.stringify(exemptionMessage) }

    const result = parseMessageBody(message, logger, discardMessage)

    expect(result).toEqual(exemptionMessage)
    expect(logger.error).not.toHaveBeenCalled()
  })

  it('should unwrap an SNS notification envelope', () => {
    const logger = buildLogger()
    const message = {
      Body: JSON.stringify({
        Type: 'Notification',
        Message: JSON.stringify(exemptionMessage)
      })
    }

    const result = parseMessageBody(message, logger, discardMessage)

    expect(result).toEqual(exemptionMessage)
  })

  it('should log and return null when the JSON is malformed', () => {
    const logger = buildLogger()
    const message = { Body: 'not json' }

    const result = parseMessageBody(message, logger, discardMessage)

    expect(result).toBeNull()
    expect(logger.error).toHaveBeenCalledWith(expect.any(Error), discardMessage)
  })

  it('should return the transformed value when a transform is supplied', () => {
    const logger = buildLogger()
    const message = { Body: JSON.stringify({ foo: 'bar' }) }
    const transform = (body) => ({ transformed: body.foo })

    const result = parseMessageBody(message, logger, discardMessage, transform)

    expect(result).toEqual({ transformed: 'bar' })
  })
})

describe('unwrapSnsNotification', () => {
  it('should return the body unchanged when it is not an SNS envelope', () => {
    const body = { applicationId: '64f1' }
    expect(unwrapSnsNotification(body)).toEqual(body)
  })
})
