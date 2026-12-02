const algorithm = "pbkdf2-sha256";
const iterations = 600_000;

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(value: string) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) {
    throw new Error("The saved authorization password is invalid.");
  }

  return Uint8Array.from(
    value.match(/.{2}/g) ?? [],
    (byte) => Number.parseInt(byte, 16)
  );
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

async function derivePasswordKey(password: string, salt: Uint8Array, rounds: number) {
  const key = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(new TextEncoder().encode(password)),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  return new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: toArrayBuffer(salt),
        iterations: rounds,
      },
      key,
      256
    )
  );
}

export async function hashAuthorizationPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePasswordKey(password, salt, iterations);

  return `${algorithm}$${iterations}$${toHex(salt)}$${toHex(hash)}`;
}

export async function verifyAuthorizationPassword(
  password: string,
  storedHash: string
) {
  const [storedAlgorithm, roundsText, saltText, hashText, extra] =
    storedHash.split("$");
  const rounds = Number(roundsText);

  if (
    storedAlgorithm !== algorithm ||
    extra !== undefined ||
    !Number.isSafeInteger(rounds) ||
    rounds < 100_000 ||
    rounds > 1_000_000
  ) {
    throw new Error("The saved authorization password has an invalid format.");
  }

  const salt = fromHex(saltText ?? "");
  const expectedHash = fromHex(hashText ?? "");
  if (salt.length !== 16 || expectedHash.length !== 32) {
    throw new Error("The saved authorization password has an invalid format.");
  }
  const actualHash = await derivePasswordKey(password, salt, rounds);

  if (actualHash.length !== expectedHash.length) return false;

  let difference = 0;
  for (let index = 0; index < actualHash.length; index += 1) {
    difference |= actualHash[index] ^ expectedHash[index];
  }

  return difference === 0;
}
