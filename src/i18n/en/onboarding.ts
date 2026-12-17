// onboarding strings (owned by one feature area; keep keys grouped here)
export default {
  title: 'Travelogue',
  welcome: 'Welcome!',
  register: 'Sign in to your account',
  connecting: 'Connecting',
  fields: {
    server: 'Server address',
    name: 'Username',
    password: 'Password',
  },
  signIn: 'Sign in',
  connectingButton: 'Connecting…',
  goBack: 'Go back',
  withoutAccount: 'Use without an account',
  errors: {
    serverRequired: 'Enter the server address.',
    serverInvalid: 'This doesn’t look like a web address. Check it and try again.',
    nameRequired: 'Enter your username.',
    passwordRequired: 'Enter your password.',
    unreachable: 'Can’t reach this address. Check it and try again.',
    offline: 'You’re offline. Connect to the internet and try again.',
    credentials: 'Username or password is wrong.',
    unknown: 'Something went wrong. Try again.',
  },
  // vue-i18n plural: 1 | n
  summary: 'There is 1 problem with the form. | There are {count} problems with the form.',
}
