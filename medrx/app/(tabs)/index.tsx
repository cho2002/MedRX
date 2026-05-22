import { useState } from 'react';
import {
    View, Text, TextInput, Pressable,
    StyleSheet, ActivityIndicator, Alert,
    KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { login as apiLogin, register as apiRegister } from '@/service/api';
import { C, S } from '@/constants/styles';

type Mode = 'signin' | 'signup';

export default function LoginScreen() {
    const router = useRouter();
    const { login } = useAuth();

    const [mode, setMode] = useState<Mode>('signin');
    const [loading, setLoading] = useState(false);

    // Sign In fields
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    // Sign Up fields
    const [suName, setSuName] = useState('');
    const [suPhone, setSuPhone] = useState('');
    const [suEmail, setSuEmail] = useState('');
    const [suPassword, setSuPassword] = useState('');
    const [suConfirm, setSuConfirm] = useState('');

    const handleLogin = async () => {
        const em = email.trim().toLowerCase();
        const pw = password;
        if (!em || !pw) { Alert.alert('Error', 'Please enter email and password'); return; }
        setLoading(true);
        try {
            const user = await apiLogin(em, pw);
            login(user);
            switch (user.role) {
                case 'admin':      router.replace('/(tabs)/admin');    break;
                case 'customer':   router.replace('/(tabs)/customer'); break;
                case 'doctor':     router.replace('/(tabs)/doctor');   break;
                case 'supplier':   router.replace('/(tabs)/supplier'); break;
                case 'deli_agent': router.replace('/(tabs)/agent');    break;
                default:           router.replace('/(tabs)/admin');
            }
        } catch {
            Alert.alert('Login Failed', 'Invalid email or password');
        } finally {
            setLoading(false);
        }
    };

    const handleRegister = async () => {
        if (!suName.trim() || !suPhone.trim() || !suEmail.trim() || !suPassword) {
            Alert.alert('Error', 'All fields are required'); return;
        }
        if (suPassword !== suConfirm) {
            Alert.alert('Error', 'Passwords do not match'); return;
        }
        if (!/^\d{10}$/.test(suPhone.trim())) {
            Alert.alert('Error', 'Enter a valid 10-digit phone number'); return;
        }
        setLoading(true);
        try {
            const user = await apiRegister({
                name: suName.trim(),
                phone: suPhone.trim(),
                email: suEmail.trim().toLowerCase(),
                password: suPassword,
            });
            login(user);
            router.replace('/(tabs)/customer');
        } catch (err: any) {
            Alert.alert('Registration Failed', err?.message || 'Could not create account. Try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView style={styles.outer} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

                {/* Left Panel */}
                <View style={styles.left}>
                    <View style={styles.logoRow}>
                        <View style={styles.logoIcon}>
                            <Text style={{ fontSize: 22 }}>💊</Text>
                        </View>
                        <Text style={styles.logoText}>MedRx</Text>
                    </View>
                    <Text style={styles.headline}>Digital Pharmacy{'\n'}Operations,{'\n'}Synchronized.</Text>
                    <Text style={styles.tagline}>
                        Sign in to manage medicines, verify prescriptions, process orders, and track deliveries.
                    </Text>
                </View>

                {/* Right Panel */}
                <View style={styles.right}>

                    {/* Toggle Tabs */}
                    <View style={styles.tabs}>
                        <Pressable
                            style={[styles.tab, mode === 'signin' && styles.tabActive]}
                            onPress={() => setMode('signin')}
                        >
                            <Text style={[styles.tabText, mode === 'signin' && styles.tabTextActive]}>Sign In</Text>
                        </Pressable>
                        <Pressable
                            style={[styles.tab, mode === 'signup' && styles.tabActive]}
                            onPress={() => setMode('signup')}
                        >
                            <Text style={[styles.tabText, mode === 'signup' && styles.tabTextActive]}>Sign Up</Text>
                        </Pressable>
                    </View>

                    {mode === 'signin' ? (
                        <>
                            <Text style={styles.signInTitle}>Welcome back</Text>
                            <Text style={styles.signInSub}>Enter your credentials to access the platform.</Text>

                            <Text style={styles.fieldLabel}>Email</Text>
                            <TextInput
                                style={S.input}
                                placeholder="you@example.com"
                                value={email}
                                onChangeText={setEmail}
                                autoCapitalize="none"
                                keyboardType="email-address"
                                placeholderTextColor={C.gray400}
                            />

                            <Text style={styles.fieldLabel}>Password</Text>
                            <TextInput
                                style={S.input}
                                placeholder="••••••••"
                                value={password}
                                onChangeText={setPassword}
                                secureTextEntry
                                placeholderTextColor={C.gray400}
                            />

                            <Pressable
                                style={[S.btnPrimary, loading && { opacity: 0.7 }]}
                                onPress={handleLogin}
                                disabled={loading}
                            >
                                {loading
                                    ? <ActivityIndicator color={C.white} />
                                    : <Text style={S.btnPrimaryText}>Sign In</Text>
                                }
                            </Pressable>

                            <Text style={styles.switchHint}>
                                Don't have an account?{' '}
                                <Text style={styles.switchLink} onPress={() => setMode('signup')}>Sign Up</Text>
                            </Text>
                        </>
                    ) : (
                        <>
                            <Text style={styles.signInTitle}>Create Account</Text>
                            <Text style={styles.signInSub}>Register as a customer to start ordering.</Text>

                            <Text style={styles.fieldLabel}>Full Name</Text>
                            <TextInput
                                style={S.input}
                                placeholder="John Doe"
                                value={suName}
                                onChangeText={setSuName}
                                placeholderTextColor={C.gray400}
                            />

                            <Text style={styles.fieldLabel}>Phone Number</Text>
                            <TextInput
                                style={S.input}
                                placeholder="10-digit mobile number"
                                value={suPhone}
                                onChangeText={setSuPhone}
                                keyboardType="phone-pad"
                                maxLength={10}
                                placeholderTextColor={C.gray400}
                            />

                            <Text style={styles.fieldLabel}>Email</Text>
                            <TextInput
                                style={S.input}
                                placeholder="you@example.com"
                                value={suEmail}
                                onChangeText={setSuEmail}
                                autoCapitalize="none"
                                keyboardType="email-address"
                                placeholderTextColor={C.gray400}
                            />

                            <Text style={styles.fieldLabel}>Password</Text>
                            <TextInput
                                style={S.input}
                                placeholder="••••••••"
                                value={suPassword}
                                onChangeText={setSuPassword}
                                secureTextEntry
                                placeholderTextColor={C.gray400}
                            />

                            <Text style={styles.fieldLabel}>Confirm Password</Text>
                            <TextInput
                                style={S.input}
                                placeholder="••••••••"
                                value={suConfirm}
                                onChangeText={setSuConfirm}
                                secureTextEntry
                                placeholderTextColor={C.gray400}
                            />

                            <Pressable
                                style={[S.btnPrimary, loading && { opacity: 0.7 }]}
                                onPress={handleRegister}
                                disabled={loading}
                            >
                                {loading
                                    ? <ActivityIndicator color={C.white} />
                                    : <Text style={S.btnPrimaryText}>Create Account</Text>
                                }
                            </Pressable>

                            <Text style={styles.switchHint}>
                                Already have an account?{' '}
                                <Text style={styles.switchLink} onPress={() => setMode('signin')}>Sign In</Text>
                            </Text>
                        </>
                    )}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    outer: { flex: 1, backgroundColor: C.bg },
    scroll: { flexGrow: 1, flexDirection: Platform.OS === 'web' ? 'row' as any : 'column' },
    left: {
        backgroundColor: C.green,
        padding: 40,
        justifyContent: 'center',
        flex: Platform.OS === 'web' ? 1 : undefined,
        minHeight: Platform.OS === 'web' ? undefined : 200,
    },
    logoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 32 },
    logoIcon: {
        width: 44, height: 44, borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.2)',
        alignItems: 'center', justifyContent: 'center', marginRight: 10,
    },
    logoText: { fontSize: 22, fontWeight: '800', color: C.white },
    headline: { fontSize: 32, fontWeight: '800', color: C.white, lineHeight: 40, marginBottom: 16 },
    tagline: { fontSize: 14, color: 'rgba(255,255,255,0.8)', lineHeight: 22 },
    right: {
        backgroundColor: C.white,
        padding: 32,
        flex: Platform.OS === 'web' ? 1 : undefined,
        justifyContent: 'center',
    },
    tabs: {
        flexDirection: 'row',
        backgroundColor: C.gray100,
        borderRadius: 12,
        padding: 4,
        marginBottom: 24,
    },
    tab: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        borderRadius: 10,
    },
    tabActive: {
        backgroundColor: C.white,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 4,
        elevation: 2,
    },
    tabText: { fontSize: 14, fontWeight: '600', color: C.gray400 },
    tabTextActive: { color: C.green },
    signInTitle: { fontSize: 24, fontWeight: '800', color: C.black, marginBottom: 6 },
    signInSub: { fontSize: 14, color: C.gray500, marginBottom: 20 },
    fieldLabel: { fontSize: 13, fontWeight: '600', color: C.gray400 as any, marginBottom: 6 },
    switchHint: { textAlign: 'center', fontSize: 13, color: C.gray500, marginTop: 20 },
    switchLink: { color: C.green, fontWeight: '700' },
});
