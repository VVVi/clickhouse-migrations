import type { MigrationOptions } from './migrate';
import { VERSION } from './version';

const help = `Usage: clickhouse-migrations [options] [command]

ClickHouse migrations.

Options:
  -V, --version      output the version number
  -h, --help         display help for command

Commands:
  migrate [options]  Apply migrations.
  help [command]     display help for command`;

const valueOptions = new Map([
  ['--host', { argument: '<name>', description: 'ClickHouse hostname (ex: http://clickhouse:8123)' }],
  ['--user', { argument: '<name>', description: 'Username' }],
  ['--password', { argument: '<password>', description: 'Password' }],
  ['--db', { argument: '<name>', description: 'Database name' }],
  ['--migrations-home', { argument: '<dir>', description: "Migrations' directory" }],
  [
    '--db-engine',
    { argument: '<value>', description: 'ON CLUSTER and/or ENGINE clauses for database (default: "ENGINE=Atomic")' },
  ],
  ['--table-engine', { argument: '<value>', description: 'Engine for the _migrations table (default: "MergeTree")' }],
  ['--timeout', { argument: '<value>', description: 'Client request timeout (milliseconds, default: 30000)' }],
  ['--ca-cert', { argument: '<path>', description: 'CA certificate file path' }],
  ['--cert', { argument: '<path>', description: 'Client certificate file path' }],
  ['--key', { argument: '<path>', description: 'Client key file path' }],
]);

const optionHelp = Array.from(valueOptions, ([name, { argument, description }]) => {
  const label = `${name} ${argument}`;
  return `  ${label.padEnd(25)}${description}`;
});

const migrateHelp = `Usage: clickhouse-migrations migrate [options]

Apply migrations.

Options:
${optionHelp.join('\n')}
  --skip-db-creation       Skip database creation (default: false)
  -h, --help               display help for command`;

const parse_migrate = (args: string[], env: NodeJS.ProcessEnv): MigrationOptions | string => {
  const values = new Map<string, string>();
  let positionalCount = 0;
  let skipDbCreation = env.CH_MIGRATIONS_SKIP_DB_CREATION === 'true';

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--') {
      positionalCount += args.length - i - 1;
      break;
    }
    if (!arg.startsWith('-') || arg === '-') {
      positionalCount++;
      continue;
    }
    if (arg === '--version' || arg === '-V') return VERSION;
    if (arg === '--help' || arg === '-h') return migrateHelp;
    if (arg === '--skip-db-creation') {
      skipDbCreation = true;
      continue;
    }

    const separator = arg.indexOf('=');
    const name = separator === -1 ? arg : arg.slice(0, separator);
    const option = valueOptions.get(name);
    if (!option) {
      throw new Error(`error: unknown option '${arg}'`);
    }
    const value = separator === -1 ? args[++i] : arg.slice(separator + 1);
    if (value === undefined) {
      throw new Error(`error: option '${name} ${option.argument}' argument missing`);
    }
    values.set(name, value);
  }

  if (positionalCount) {
    throw new Error(`error: too many arguments for 'migrate'. Expected 0 arguments but got ${positionalCount}.`);
  }

  const required = (name: string, fallback: string | undefined) => {
    const value = values.get(name) ?? fallback;
    if (value === undefined) {
      throw new Error(`error: required option '${name} ${valueOptions.get(name)?.argument}' not specified`);
    }
    return value;
  };

  return {
    host: required('--host', env.CH_MIGRATIONS_HOST),
    username: required('--user', env.CH_MIGRATIONS_USER),
    password: required('--password', env.CH_MIGRATIONS_PASSWORD),
    db_name: required('--db', env.CH_MIGRATIONS_DB),
    migrations_home: required('--migrations-home', env.CH_MIGRATIONS_HOME),
    db_engine: values.get('--db-engine') ?? env.CH_MIGRATIONS_DB_ENGINE,
    table_engine: values.get('--table-engine') ?? env.CH_MIGRATIONS_TABLE_ENGINE,
    timeout: values.get('--timeout') ?? env.CH_MIGRATIONS_TIMEOUT,
    ca_cert: values.get('--ca-cert') ?? env.CH_MIGRATIONS_CA_CERT,
    cert: values.get('--cert') ?? env.CH_MIGRATIONS_CERT,
    key: values.get('--key') ?? env.CH_MIGRATIONS_KEY,
    skip_db_creation: skipDbCreation,
  };
};

/** Return the migration options or the help/version text to print. */
const parse_command = ([command, ...args]: string[], env: NodeJS.ProcessEnv): MigrationOptions | string => {
  if (command === 'migrate') return parse_migrate(args, env);
  if (command === '--version' || command === '-V') return VERSION;
  if (command === '--help' || command === '-h') return help;
  if (command === 'help') {
    if (!args.length) return help;
    if (args[0] === 'migrate') return migrateHelp;
    throw new Error(help);
  }

  if (!command) throw new Error(help);
  throw new Error(`error: unknown ${command.startsWith('-') ? 'option' : 'command'} '${command}'`);
};

export { parse_command };
