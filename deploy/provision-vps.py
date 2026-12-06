"""Provision isolated Jaarmo resources on the existing VPS without printing secrets."""
import json
import pathlib
import secrets
import subprocess
import urllib.parse
import datetime

def run(args, data=None):
    result = subprocess.run(args, input=data, text=True, capture_output=True)
    if result.returncode:
        raise RuntimeError('Provisioning command failed; inspect the service locally (command output suppressed to protect credentials)')
    return result.stdout.strip()

def inspect(name):
    return json.loads(run(['docker', 'inspect', name]))[0]

def environment(container):
    return dict(item.split('=', 1) for item in container['Config']['Env'] if '=' in item)

path = pathlib.Path('/root/jaarmo.ir/.env.production')
current = path.read_text()
if '\nDATABASE_URL=' in '\n' + current:
    print('Connection settings already provisioned; preserving them.')
    raise SystemExit(0)

pg = environment(inspect('postgres'))
pg_user = pg['POSTGRES_USER']
databases = run(['docker','exec','postgres','psql','-U',pg_user,'-d','postgres','-Atc','SELECT datname FROM pg_database']).splitlines()
database = 'jaarmo' if 'jaarmo' not in databases else 'jaarmo_store'
if database in databases:
    raise RuntimeError('Both candidate Jaarmo databases exist; refusing to overwrite existing data')
role = 'jaarmo_app_' + secrets.token_hex(4)
password = secrets.token_hex(32)
run(['docker','exec','postgres','psql','-U',pg_user,'-d','postgres','-v','ON_ERROR_STOP=1','-c',f"CREATE ROLE {role} LOGIN PASSWORD '{password}'"])
run(['docker','exec','postgres','createdb','-U',pg_user,'-O',role,database])
run(['docker','exec','postgres','psql','-U',pg_user,'-d','postgres','-c',f'REVOKE ALL ON DATABASE {database} FROM PUBLIC'])

redis = inspect('redis')
redis_cmd = redis['Config']['Cmd']
if '--requirepass' in redis_cmd:
    redis_password = redis_cmd[redis_cmd.index('--requirepass')+1]
else:
    raise RuntimeError('Redis credentials require inspection; no service settings were changed')

minio = environment(inspect('minio-minio-1'))
config = '/tmp/jaarmo-provision-' + secrets.token_hex(8)
mc = ['docker','exec','minio-minio-1','mc','--config-dir',config]
run(mc + ['alias','set','local','http://127.0.0.1:9000',minio['MINIO_ROOT_USER'],minio['MINIO_ROOT_PASSWORD']])
bucket = 'jaarmo-images'
# Never reuse a bucket with unknown ownership.
buckets = run(mc + ['ls','--json','local'])
if any(json.loads(line).get('key','').rstrip('/') == bucket for line in buckets.splitlines() if line.strip()):
    bucket = 'jaarmo-images-' + secrets.token_hex(4)
run(mc + ['mb','local/'+bucket])
access = 'jaarmo-' + secrets.token_hex(8)
secret = secrets.token_hex(32)
policy_name = access
policy = {'Version':'2012-10-17','Statement':[
    {'Effect':'Allow','Action':['s3:GetBucketLocation','s3:ListBucket'],'Resource':['arn:aws:s3:::'+bucket]},
    {'Effect':'Allow','Action':['s3:GetObject','s3:PutObject','s3:DeleteObject'],'Resource':['arn:aws:s3:::'+bucket+'/*']},
]}
policy_path = config + '/policy.json'
run(['docker','exec','-i','minio-minio-1','sh','-c','cat > '+policy_path],json.dumps(policy))
run(mc + ['admin','user','add','local',access,secret])
run(mc + ['admin','policy','create','local',policy_name,policy_path])
run(mc + ['admin','policy','attach','local',policy_name,'--user',access])

stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d-%H%M%S')
backup = pathlib.Path('/opt/backups/jaarmo/shared-storage-'+stamp)
backup.mkdir(parents=True,mode=0o700)
(backup/'.env.production').write_text(current)
(backup/'.env.production').chmod(0o600)
settings = {
    'DATABASE_URL':f'postgresql://{role}:{password}@postgres:5432/{database}',
    'REDIS_URL':'redis://:'+urllib.parse.quote(redis_password,safe='')+'@redis:6379/0',
    'REDIS_PREFIX':'jaarmo:',
    'MINIO_ENDPOINT':'http://minio-minio-1:9000',
    'MINIO_ACCESS_KEY':access,'MINIO_SECRET_KEY':secret,'MINIO_BUCKET':bucket,
    'LEGACY_AUTH_DB':'/legacy/auth.sqlite',
}
temporary = path.with_suffix('.new')
temporary.write_text(current.rstrip()+'\n'+'\n'.join(key+'='+value for key,value in settings.items())+'\n')
temporary.chmod(0o600)
temporary.replace(path)
run(['docker','exec','minio-minio-1','rm','-rf',config])
print('Provisioned database '+database+', an isolated PostgreSQL role, and a private MinIO bucket/account. Redis settings saved. Secrets were not printed.')
