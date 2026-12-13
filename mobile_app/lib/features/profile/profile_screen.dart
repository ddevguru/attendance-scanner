import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _picker = ImagePicker();

  String _email = '';
  String _role = '';
  String _areaCity = '';
  String? _photoDataUri;
  Uint8List? _photoBytes;
  bool _loading = true;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _loadProfile();
  }

  Future<void> _loadProfile() async {
    setState(() => _loading = true);
    try {
      final res = await ref.read(apiClientProvider).dio.get('/users/profile');
      final p = res.data['profile'] as Map<String, dynamic>;
      _nameCtrl.text = (p['full_name'] as String?) ?? '';
      _phoneCtrl.text = (p['phone'] as String?) ?? '';
      _email = (p['email'] as String?) ?? '';
      _role = (p['role'] as String?) ?? 'USER';
      final extra = p['additional_profile_fields'] as Map<String, dynamic>?;
      _areaCity = (extra?['area_city_name'] as String?) ?? '';
      final rawPhoto = p['profile_photo'] as String?;
      if (rawPhoto != null && rawPhoto.contains(',')) {
        try {
          _photoBytes = base64Decode(rawPhoto.split(',').last);
        } catch (_) {}
      }
      _photoDataUri = rawPhoto;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _pickPhoto(ImageSource source) async {
    final picked = await _picker.pickImage(
      source: source,
      maxWidth: 480,
      maxHeight: 480,
      imageQuality: 80,
    );
    if (picked == null) return;
    final bytes = await picked.readAsBytes();
    setState(() {
      _photoBytes = bytes;
      _photoDataUri = 'data:image/jpeg;base64,${base64Encode(bytes)}';
    });
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await ref.read(apiClientProvider).dio.put('/users/profile', data: {
        'full_name': _nameCtrl.text.trim(),
        'phone': _phoneCtrl.text.trim(),
        if (_photoDataUri != null) 'profile_photo': _photoDataUri,
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Profile updated successfully.')),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('My Profile')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Center(
                        child: Column(
                          children: [
                            CircleAvatar(
                              radius: 44,
                              backgroundColor: AppTheme.navy,
                              backgroundImage: _photoBytes != null
                                  ? MemoryImage(_photoBytes!)
                                  : (_photoDataUri != null &&
                                          _photoDataUri!.startsWith('http')
                                      ? NetworkImage(_photoDataUri!)
                                          as ImageProvider
                                      : null),
                              child: (_photoBytes == null &&
                                      (_photoDataUri == null ||
                                          !_photoDataUri!.startsWith('http')))
                                  ? const Icon(Icons.person_rounded,
                                      size: 44, color: Colors.white)
                                  : null,
                            ),
                            const SizedBox(height: 10),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                OutlinedButton.icon(
                                  icon: const Icon(Icons.camera_alt_outlined,
                                      size: 18),
                                  label: const Text('Camera'),
                                  onPressed: () =>
                                      _pickPhoto(ImageSource.camera),
                                ),
                                const SizedBox(width: 10),
                                OutlinedButton.icon(
                                  icon: const Icon(Icons.photo_library_outlined,
                                      size: 18),
                                  label: const Text('Upload'),
                                  onPressed: () =>
                                      _pickPhoto(ImageSource.gallery),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text('Email: $_email',
                          style: const TextStyle(color: AppTheme.textMuted)),
                      if (_areaCity.isNotEmpty)
                        Text('Area / City: $_areaCity',
                            style: const TextStyle(color: AppTheme.textMuted)),
                      Text('Role: $_role',
                          style: const TextStyle(color: AppTheme.textMuted)),
                      const SizedBox(height: 16),
                      TextField(
                        controller: _nameCtrl,
                        decoration:
                            const InputDecoration(labelText: 'Full Name'),
                      ),
                      const SizedBox(height: 12),
                      TextField(
                        controller: _phoneCtrl,
                        decoration:
                            const InputDecoration(labelText: 'Mobile Number'),
                      ),
                      const SizedBox(height: 18),
                      ElevatedButton(
                        onPressed: _saving ? null : _save,
                        child: Text(_saving ? 'Saving...' : 'Save Changes'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
    );
  }
}

