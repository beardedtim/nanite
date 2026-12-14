/** Where the API reports a failure the client only sees as an error status. */
export type Log = (message: string, cause: unknown) => void;
