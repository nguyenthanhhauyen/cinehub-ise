package cinehub

/** Local execution inputs; never log credential values. */
class RecordedInputs {
    static String required(String key) {
        String value = System.getenv(key)
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalStateException('Set the local environment variable ' + key + ' before launching Katalon Studio. See README.')
        }
        return value
    }

    static String baseUrl() {
        String value = System.getenv('CINEHUB_BASE_URL') ?: 'http://localhost:5173'
        return value.trim().replaceAll('/+$', '')
    }

    static String newRegistrationEmail() {
        return 'qa.uc01.' + UUID.randomUUID().toString().replace('-', '') + '@example.test'
    }
}
