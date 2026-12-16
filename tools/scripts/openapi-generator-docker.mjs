/** Mantiene los archivos generados bajo la identidad del usuario invocante en Linux. */
export function dockerGeneratorArgs(
  root,
  version,
  { platform = process.platform, uid = process.getuid?.(), gid = process.getgid?.() } = {},
) {
  const user = [];
  if (platform === 'linux') {
    if (!Number.isSafeInteger(uid) || uid < 0 || !Number.isSafeInteger(gid) || gid < 0) {
      throw new Error('No se pudo determinar UID/GID para generar el cliente con Docker');
    }
    user.push('--user', `${uid}:${gid}`);
  }
  return [
    'run',
    '--rm',
    ...user,
    '-v',
    `${root}:/local`,
    `openapitools/openapi-generator-cli:v${version}`,
  ];
}
