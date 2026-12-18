# marine-licensing-public-register

This service stores consented application submissions for the marine licensing public register.

- [Requirements](#requirements)
  - [Node.js](#nodejs)
- [Local development](#local-development)
  - [Setup](#setup)
  - [Development](#development)
  - [Testing](#testing)
  - [Production](#production)
  - [Npm scripts](#npm-scripts)
  - [Update dependencies](#update-dependencies)
  - [Formatting](#formatting)
    - [Windows prettier issue](#windows-prettier-issue)
- [API endpoints](#api-endpoints)
- [Development helpers](#development-helpers)
  - [MongoDB Locks](#mongodb-locks)
  - [Proxy](#proxy)
- [Docker](#docker)
  - [Development image](#development-image)
  - [Production image](#production-image)
  - [Docker Compose](#docker-compose)
  - [Dependabot](#dependabot)
  - [SonarCloud](#sonarcloud)
- [Licence](#licence)
  - [About the licence](#about-the-licence)

## Requirements

The marine licensing backend publishes messages to the `marine_licensing_public_register` SNS topic when an application is submitted with consent to share on the public register. This service consumes those messages from an SQS queue subscribed to the topic, then processes each message and saves the record to MongoDB.

### Node.js

Please install [Node.js](http://nodejs.org/) `>= v24.22.3` and [npm](https://nodejs.org/) `>= v11`. You will find it
easier to use the Node Version Manager [nvm](https://github.com/creationix/nvm)

To use the correct version of Node.js for this application, via nvm:

```bash
cd marine-licensing-public-register
nvm use
```

## Local development

### Setup

Install application dependencies:

```bash
npm install
```

### Git hooks

Install git hooks (optional)

```bash
npm run git:hooks
```

### Development

To run the application in `development` mode run:

```bash
npm run dev
```

### Testing

To test the application run:

```bash
npm run test
```

### Production

To mimic the application running in `production` mode locally run:

```bash
npm start
```

### Npm scripts

All available Npm scripts can be seen in [package.json](./package.json).
To view them in your command line run:

```bash
npm run
```

### Update dependencies

To update dependencies use [npm-check-updates](https://github.com/raineorshine/npm-check-updates):

> The following script is a good start. Check out all the options on
> the [npm-check-updates](https://github.com/raineorshine/npm-check-updates)

```bash
ncu --interactive --format group
```

### Formatting

#### Windows prettier issue

If you are having issues with formatting of line breaks on Windows update your global git config by running:

```bash
git config --global core.autocrlf false
```

## API endpoints

| Endpoint                        | Description                                                                                                                                                         |
| :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET: /health`                  | Health                                                                                                                                                              |
| `GET: /application-submissions` | List published application submissions                                                                                                                              |
| `GET: /marine-licences`         | List published marine licence applications. `?sort=closingDate` (default, soonest first) or `?sort=recentlyPublished` (newest first), then by application reference |
| `GET: /documentation`           | Redoc API documentation                                                                                                                                             |
| `GET: /swagger.json`            | OpenAPI specification                                                                                                                                               |

## Development helpers

### MongoDB Locks

If you require a write lock for Mongo you can acquire it via `server.locker` or `request.locker`:

```javascript
async function doStuff(server) {
  const lock = await server.locker.lock('unique-resource-name')

  if (!lock) {
    // Lock unavailable
    return
  }

  try {
    // do stuff
  } finally {
    await lock.free()
  }
}
```

Keep it small and atomic.

You may use **using** for the lock resource management.
Note test coverage reports do not like that syntax.

```javascript
async function doStuff(server) {
  await using lock = await server.locker.lock('unique-resource-name')

  if (!lock) {
    // Lock unavailable
    return
  }

  // do stuff

  // lock automatically released
}
```

Helper methods are also available in `/src/helpers/mongo-lock.js`.

### Proxy

We are using forward-proxy which is set up by default. To make use of this: `import { fetch } from 'undici'` then
because of the `setGlobalDispatcher(new ProxyAgent(proxyUrl))` calls will use the ProxyAgent Dispatcher

If you are not using Wreck, Axios or Undici or a similar http that uses `Request`. Then you may have to provide the
proxy dispatcher:

To add the dispatcher to your own client:

```javascript
import { ProxyAgent } from 'undici'

return await fetch(url, {
  dispatcher: new ProxyAgent({
    uri: proxyUrl,
    keepAliveTimeout: 10,
    keepAliveMaxTimeout: 10
  })
})
```

## Docker

Build:

```bash
docker build --no-cache --tag marine-licensing-public-register .
```

Run:

```bash
docker run -e PORT=3001 -p 3001:3001 marine-licensing-public-register
```

### Docker Compose

A local environment with:

- Redis
- MongoDB (single-member replica set — see below)
- This service

Local SNS/SQS (including the `marine_licensing_public_register` topic, queue, DLQ, and subscription) come from **Floci in marine-licensing-backend**. Start that stack first so both services share the `cdp-tenant` Docker network, then:

```bash
docker compose up --build -d
```

When running this service on the host (`npm run dev`), set `SQS_ENDPOINT=http://localhost:4566` (the default) so it reaches Floci via the backend compose port mapping.

#### MongoDB

The composed MongoDB runs as a single-member replica set (`rs0`) so that
multi-document transactions work locally, matching the replica sets in all
deployed environments. The in-memory test server is also a single-member
replica set, with its binary version pinned in
`.vite/mongo-memory-server.js` to match the `mongo` image version in
`compose.yml`.

Inside Docker the app uses `mongodb://mongodb:27017/`. The replica set
advertises its member as `mongodb:27017`, which only resolves inside the
Docker network. Clients on the host (mongosh, MongoDB Compass, `npm run dev`)
must skip topology discovery by connecting with:

```text
mongodb://localhost:27017/?directConnection=true
```

The replica set is initiated automatically by the `mongodb` service
healthcheck. Existing `mongodb-data` volumes survive the upgrade; if a local
instance ever ends up in a broken replica-set state, reset it with
`docker compose down -v` (this deletes local data).

MongoDB records can also be created when Mongo starts by editing the scripts in `./compose/mongo/`.

### Dependabot

We have added an example dependabot configuration file to the repository. You can enable it by renaming
the [.github/example.dependabot.yml](.github/example.dependabot.yml) to `.github/dependabot.yml`

### SonarCloud

Instructions for setting up SonarCloud can be found in [sonar-project.properties](./sonar-project.properties)

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and applications when using this information.

> Contains public sector information licensed under the Open Government license v3

### About the licence

The Open Government Licence (OGL) was developed by the Controller of Her Majesty's Stationery Office (HMSO) to enable
information providers in the public sector to license the use and re-use of their information under a common open
licence.

It is designed to encourage use and re-use of information freely and flexibly, with only a few conditions.
