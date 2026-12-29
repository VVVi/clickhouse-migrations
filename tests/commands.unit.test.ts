import { describe, expect, it } from '@jest/globals';
import { parse_command } from '../src/commands';

const env = {
  CH_MIGRATIONS_HOST: 'http://localhost:8123',
  CH_MIGRATIONS_USER: 'default',
  CH_MIGRATIONS_PASSWORD: '',
  CH_MIGRATIONS_DB: 'analytics',
  CH_MIGRATIONS_HOME: './my migrations',
  CH_MIGRATIONS_DB_ENGINE: 'ON CLUSTER test ENGINE=Atomic',
  CH_MIGRATIONS_TABLE_ENGINE: 'ReplacingMergeTree',
  CH_MIGRATIONS_TIMEOUT: '60000',
  CH_MIGRATIONS_CA_CERT: 'ca.pem',
  CH_MIGRATIONS_CERT: 'client.pem',
  CH_MIGRATIONS_KEY: 'client.key',
  CH_MIGRATIONS_SKIP_DB_CREATION: 'true',
};

describe('migrate options', () => {
  it('maps both argument forms and environment variables to the same migration options', () => {
    const args = [
      'migrate',
      '--host=http://localhost:8123',
      '--user',
      'default',
      '--password=',
      '--db',
      'analytics',
      '--migrations-home',
      './my migrations',
      '--db-engine=ON CLUSTER test ENGINE=Atomic',
      '--table-engine',
      'ReplacingMergeTree',
      '--timeout=60000',
      '--ca-cert=ca.pem',
      '--cert',
      'client.pem',
      '--key=client.key',
      '--skip-db-creation',
    ];

    const expected = {
      host: 'http://localhost:8123',
      username: 'default',
      password: '',
      db_name: 'analytics',
      migrations_home: './my migrations',
      db_engine: 'ON CLUSTER test ENGINE=Atomic',
      table_engine: 'ReplacingMergeTree',
      timeout: '60000',
      ca_cert: 'ca.pem',
      cert: 'client.pem',
      key: 'client.key',
      skip_db_creation: true,
    };

    expect(parse_command(args, {})).toEqual(expected);
    expect(parse_command(['migrate'], env)).toEqual(expected);
  });

  it('uses the last explicit value over environment defaults, even when empty', () => {
    const options = parse_command(['migrate', '--user=first', '--user', 'last', '--password', ''], {
      ...env,
      CH_MIGRATIONS_PASSWORD: 'from-env',
    });

    expect(options).toMatchObject({ host: env.CH_MIGRATIONS_HOST, username: 'last', password: '' });
  });

  it('accepts a password starting with a dash', () => {
    expect(parse_command(['migrate', '--password', '-a=b'], env)).toMatchObject({ password: '-a=b' });
  });

  it.each([undefined, 'false', '1'])(
    'keeps database creation enabled for CH_MIGRATIONS_SKIP_DB_CREATION=%s',
    (value) => {
      expect(parse_command(['migrate'], { ...env, CH_MIGRATIONS_SKIP_DB_CREATION: value })).toMatchObject({
        skip_db_creation: false,
      });
    },
  );

  it.each([
    ['CH_MIGRATIONS_HOST', '--host <name>'],
    ['CH_MIGRATIONS_USER', '--user <name>'],
    ['CH_MIGRATIONS_PASSWORD', '--password <password>'],
    ['CH_MIGRATIONS_DB', '--db <name>'],
    ['CH_MIGRATIONS_HOME', '--migrations-home <dir>'],
  ])('requires the matching option when %s is unset', (key, option) => {
    expect(() => parse_command(['migrate'], { ...env, [key]: undefined })).toThrow(
      `error: required option '${option}' not specified`,
    );
  });
});
