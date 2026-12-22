<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

SKF Server зберігає останні показники в пам’яті й надає HTTP API на порту 3002. Без `MODBUS_HOST` працює лише HTTP API.

## TENSE TPM-04SH через VKModule ENET-485

1. У [ENET-485](https://vkmodule.com.ua/Converter/ConverterENET485.html) встановіть TCP Server, локальний порт 502, Modbus mode → Simple protocol convertion mode та увімкніть MODBUS TCP to RTU. Цей режим розрахований на одного клієнта опитування.
2. Узгодьте налаштування RS-485 конвертера та [аналізатора](https://eleksun.com.ua/sites/default/files/book_pdf/user_manual_tpm_04sh_eng.pdf). Заводські параметри TPM-04SH — 9600 біт/с, 8N1, ID 1. Кожен прилад на одній шині повинен мати окремий ID.
3. У корені проєкту створіть або відредагуйте локальний файл `.env`. Замініть IP у прикладі на адресу свого шлюзу.

```dotenv
MODBUS_HOST=192.168.1.100
MODBUS_PORT=502
MODBUS_UNIT_IDS=1
MODBUS_POLL_MS=3000
MODBUS_TIMEOUT_MS=2000
MODBUS_PROFILE=basic
```

Запустіть сервер з кореня проєкту (Node.js 22).

```sh
npm ci
npm run build
npm run start:prod
```

| Змінна середовища | Типове значення | Призначення |
| --- | --- | --- |
| `MODBUS_HOST` | відсутнє | IP або ім’я шлюзу без протоколу та порту |
| `MODBUS_PORT` | 502 | TCP-порт обміну Modbus |
| `MODBUS_UNIT_IDS` | 1 | ID від 1 до 247 через кому, наприклад `1,2,7` |
| `MODBUS_POLL_MS` | 3000 | Пауза після повного циклу опитування всіх ID, мс |
| `MODBUS_TIMEOUT_MS` | 2000 | Тайм-аут підключення та кожного читання, мс |
| `MODBUS_PROFILE` | basic | Формули перерахунку для всіх приладів на шлюзі |

Усі команди запуску автоматично завантажують `.env`. Змінні середовища процесу мають пріоритет. Після редагування файлу перезапустіть сервер. Якщо `MODBUS_HOST` порожній або відсутній, опитування вимкнено. Кореневий `.env` можна додати до Git, тому зберігайте секрети окремо.

### Перевірка показників

```sh
curl http://localhost:3002/api/by-id/1
curl http://localhost:3002/api/all
```

Сервер послідовно читає holding registers (FC03) за десятковими адресами 4000–4053, 4140–4147 і 4222–4225. Запис у прилади не виконується. CTR береться з 4052, VTR — з 4053 з множником 0,1. Звірте потужність під навантаженням та небаланс із дисплеєм приладу. У таблицях TENSE є дві версії масштабування.

| Профіль | Активна потужність, Вт | Небаланс, % |
| --- | --- | --- |
| [basic](https://www.nwp-shop.de/mediafiles/Sonstiges/TPM-04_-04SH_-04SH-DL/Modbus%20Register%20TPM-04%20SH%20SH-DL.pdf) | raw × 0,001 | raw × 0,001 |
| [transformer](https://storage.ua.prom.st/2604321_tense_register_tables_tpm___es_esh_tpm_04_04sh_2.pdf) | raw × CTR × VTR | raw × 0,01 |

Значення `totalImportEnergy.value` у Вт·год повертається числом, а понад `Number.MAX_SAFE_INTEGER` — десятковим рядком для збереження точності UInt64.

До першого успішного циклу `GET /api/by-id/:id` повертає 404, якщо для цього ID ще немає даних. При помилці зберігаються попередні показники та їхній `timestamp`. Перевіряйте час, щоб відрізнити останнє успішне читання від поточного. Сервер повторно підключається автоматично.

`POST /api` приймає JSON або попередній упакований бінарний формат з `X-Data-ID`. ID спільні для HTTP і Modbus, тому запис з тим самим ID замінює попередні дані. `DELETE /api` очищає пам’ять, подальше опитування знову наповнює її.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
