import { errorText } from '../api/client';

interface LoadErrorProps {
  what: string;
  error: Error;
  retry: () => unknown;
}

const LoadError = ({ what, error, retry }: LoadErrorProps) => (
  <div className="message">
    <h1>Can't load {what}</h1>
    <p>{errorText(error)}</p>
    <button className="button" type="button" onClick={() => retry()}>
      Try again
    </button>
  </div>
);

export default LoadError;
