package com.example.androidnative;

import android.app.Activity;
import android.hardware.fingerprint.FingerprintManager;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;

import com.google.crypto.tink.Aead;
import com.google.crypto.tink.KeysetHandle;
import com.google.crypto.tink.aead.AeadConfig;
import com.google.crypto.tink.integration.android.AndroidKeysetManager;

import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.Signature;
import java.util.concurrent.Executor;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.Mac;

public class SecurityAuthActivity extends Activity {
    public void authenticateWithBiometrics() throws Exception {
        BiometricManager manager = BiometricManager.from(this);
        manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG |
            BiometricManager.Authenticators.DEVICE_CREDENTIAL);
        Executor executor = ContextCompat.getMainExecutor(this);
        BiometricPrompt prompt = new BiometricPrompt(this, executor, new BiometricPrompt.AuthenticationCallback() {});
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        BiometricPrompt.CryptoObject cryptoObject = new BiometricPrompt.CryptoObject(cipher);
        BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
            .setTitle("Unlock secure vault")
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG |
                BiometricManager.Authenticators.DEVICE_CREDENTIAL)
            .build();
        prompt.authenticate(info, cryptoObject);
    }

    public void createHardwareBackedKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
            "token_aead_key",
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setUserAuthenticationRequired(true)
            .setUserAuthenticationParameters(60, KeyProperties.AUTH_BIOMETRIC_STRONG)
            .setInvalidatedByBiometricEnrollment(true)
            .build();
        generator.init(spec);
        generator.generateKey();
    }

    public void storeEncryptedToken() throws Exception {
        MasterKey masterKey = new MasterKey.Builder(this)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build();
        EncryptedSharedPreferences.create(
            this,
            "secure_tokens",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM)
            .edit()
            .putString("session_token", "sample-token")
            .apply();
    }

    public void migrateTinkKeyset() throws Exception {
        AeadConfig.register();
        KeysetHandle handle = new AndroidKeysetManager.Builder()
            .withSharedPref(this, "tink_keyset", "crypto")
            .withKeyTemplate(com.google.crypto.tink.aead.AeadKeyTemplates.AES256_GCM)
            .withMasterKeyUri("android-keystore://token_aead_key")
            .build()
            .getKeysetHandle();
        Aead aead = handle.getPrimitive(Aead.class);
        aead.encrypt("token".getBytes(), "aad".getBytes());
    }

    public void legacyFingerprintAndCustomCrypto(FingerprintManager fingerprintManager) throws Exception {
        fingerprintManager.isHardwareDetected();
        Signature.getInstance("SHA256withECDSA");
        Mac.getInstance("HmacSHA256");
        MessageDigest.getInstance("SHA-256");
    }
}
