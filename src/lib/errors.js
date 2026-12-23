export function friendlyAuthError(error) {
  if (error?.code === 'account_exists') {
    return 'An account with that email already exists. Continue to login instead.';
  }
  const message = String(error?.message || '').toLowerCase();
  if (!message) return 'Something went wrong. Please try again.';
  if (message.includes('invalid login credentials')) return 'Email or password is incorrect.';
  if (message.includes('email not confirmed')) return 'Please confirm your email address first. Check your inbox.';
  if (message.includes('user already registered')) return 'An account with that email already exists. Try logging in.';
  if (message.includes('password should be')) return 'Use a stronger password: at least 8 characters, with a letter and a number.';
  if (
    message.includes('rate limit') ||
    message.includes('too many') ||
    message.includes('only request this after') ||
    message.includes('for security purposes')
  ) {
    return 'Too many attempts. Wait a moment and try again.';
  }
  if (
    message.includes('error sending confirmation email') ||
    message.includes('error sending email') ||
    message.includes('error sending recovery email') ||
    error?.code === 'unexpected_failure'
  ) {
    return 'We could not send the email to that address. Please try again in a moment.';
  }
  if (message.includes('signups not allowed') || message.includes('signup is disabled')) {
    return 'New sign-ups are temporarily closed. Please try again later.';
  }
  if (message.includes('database error saving new user')) {
    return 'We could not create your account right now. Please try again in a moment.';
  }
  if (message.includes('invalid email') || message.includes('unable to validate email')) {
    return 'That email address does not look valid.';
  }
  if (message.includes('provider is not enabled')) return 'That sign-in provider is not enabled yet. Use email and password instead.';
  if (message.includes('popup')) return 'The sign-in window was closed before it finished.';
  if (message.includes('failed to fetch') || message.includes('network')) return 'We could not reach the server. Check your connection and try again.';
  return 'We could not complete that request. Please try again.';
}

export function friendlyDataError(error, fallback = 'Something went wrong. Please try again.') {
  const message = String(error?.message || '');
  if (/row-level security|permission denied|not authorized|jwt/i.test(message)) {
    return 'You do not have permission to do that. Try signing in again.';
  }
  if (/duplicate key/i.test(message)) return 'That record already exists.';
  if (/failed to fetch|networkerror|network request failed/i.test(message)) {
    return 'We could not reach the server. Check your connection and try again.';
  }
  if (/payload too large|file size/i.test(message)) return 'That file is too large for storage.';
  if (/mime|content type/i.test(message)) return 'That file type is not allowed.';
  return fallback;
}

export function getFunctionErrorMessage(error) {
  const context = error?.context;
  if (context && typeof context === 'object') {
    const message = context.error || context.message;
    if (typeof message === 'string') return message;
  }
  if (typeof context === 'string') {
    try {
      const parsed = JSON.parse(context);
      if (parsed?.error) return parsed.error;
    } catch {
      // Not JSON.
    }
  }
  return friendlyDataError(error);
}
