// onboarding strings (owned by one feature area; keep keys grouped here)
export default {
  title: 'Travelogue',
  welcome: 'Welcome!',
  register: 'Sign in to your account',
  connecting: 'Connecting',
  fields: {
    server: 'Server address',
    name: 'Username',
    email: 'Email address',
    password: 'Password',
  },
  signIn: 'Sign in',
  connectingButton: 'Connecting…',
  goBack: 'Go back',
  withoutAccount: 'Continue as guest',
  guestNote: 'Guest: trips stay on this device. You can create an account later under You.',
  errors: {
    serverRequired: 'Enter the server address.',
    serverInvalid: 'This doesn’t look like a web address. Check it and try again.',
    nameRequired: 'Enter your username.',
    emailRequired: 'Enter your email address.',
    passwordRequired: 'Enter your password.',
    unreachable: 'Can’t reach this address. Check it and try again.',
    offline: 'You’re offline. Connect to the internet and try again.',
    credentials: 'Username or password is wrong.',
    credentialsCloud: 'This email already has an account with a different password.',
    confirmEmail: 'New here? Check your email and confirm your address, then sign in again. Already have an account? Check your password.',
    unknown: 'Something went wrong. Try again.',
  },
  // vue-i18n plural: 1 | n
  summary: 'There is 1 problem with the form. | There are {count} problems with the form.',
}
