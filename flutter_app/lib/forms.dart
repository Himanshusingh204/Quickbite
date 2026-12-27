/// Table booking, contact details and the message form.
library;

import 'package:material_ui/material_ui.dart';

import 'data.dart';
import 'pages.dart';
import 'theme.dart';

// The same rule the server applies.
final _phonePattern = RegExp(r'^\+?[0-9 ()-]{7,20}$');

String? _required(String? v) =>
    (v ?? '').trim().isEmpty ? 'Please fill this in' : null;

String? _phone(String? v) =>
    _phonePattern.hasMatch((v ?? '').trim()) &&
        (v ?? '').replaceAll(RegExp(r'\D'), '').length >= 7
    ? null
    : 'Enter a phone number, e.g. +91 98765 43210';

Widget _field(
  String label,
  TextEditingController controller, {
  int maxLength = 80,
  int lines = 1,
  TextInputType? keyboard,
  Iterable<String>? autofill,
  String? Function(String?)? validator = _required,
}) => Padding(
  padding: const EdgeInsets.only(bottom: 12),
  child: TextFormField(
    controller: controller,
    maxLength: maxLength,
    minLines: lines,
    maxLines: lines,
    keyboardType: keyboard,
    autofillHints: autofill,
    validator: validator,
    decoration: InputDecoration(labelText: label, counterText: ''),
  ),
);

class PrivacyNote extends StatelessWidget {
  const PrivacyNote({super.key});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 12),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'What you type here is sent to the restaurant only so it can '
          'reply to you. The app has no accounts, ads or tracking. To have '
          'your details deleted, ask the restaurant.',
          style: TextStyle(color: soft, fontSize: 13),
        ),
        if (privacyUrl.isNotEmpty)
          TextButton(
            onPressed: () => openLink(context, Uri.parse(privacyUrl)),
            child: const Text('Privacy policy'),
          ),
      ],
    ),
  );
}

/// Shared send button, busy state and result message.
mixin _Submits<T extends StatefulWidget> on State<T> {
  final formKey = GlobalKey<FormState>();
  bool busy = false;

  Future<void> submit(Future<String> Function() send) async {
    if (busy || !formKey.currentState!.validate()) return;
    setState(() => busy = true);
    final messenger = ScaffoldMessenger.of(context);
    String message;
    try {
      message = await send();
    } on ApiError catch (e) {
      message = e.message;
    }
    messenger.showSnackBar(SnackBar(content: Text(message)));
    if (mounted) setState(() => busy = false);
  }

  Widget sendButton(String label, VoidCallback onPressed) => FilledButton.icon(
    onPressed: busy ? null : onPressed,
    icon: busy ? const Spinner() : const Icon(Icons.send_rounded),
    label: Text(busy ? 'Sending…' : label),
  );
}

class BookPage extends StatefulWidget {
  const BookPage({super.key, required this.store});

  final Store store;

  @override
  State<BookPage> createState() => _BookPageState();
}

class _BookPageState extends State<BookPage> with _Submits {
  final _name = TextEditingController();
  final _phoneNumber = TextEditingController();
  final _note = TextEditingController();
  final _date = TextEditingController();
  final _time = TextEditingController();
  int _guests = 2;

  @override
  void dispose() {
    for (final c in [_name, _phoneNumber, _note, _date, _time]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final d = await showDatePicker(
      context: context,
      initialDate: now,
      firstDate: now,
      lastDate: now.add(const Duration(days: 90)),
    );
    if (d != null) _date.text = '${d.year}-${two(d.month)}-${two(d.day)}';
  }

  Future<void> _pickTime() async {
    final t = await showTimePicker(
      context: context,
      initialTime: const TimeOfDay(hour: 19, minute: 30),
    );
    if (t != null) _time.text = '${two(t.hour)}:${two(t.minute)}';
  }

  Widget _picker(
    String label,
    TextEditingController c,
    IconData icon,
    VoidCallback pick,
  ) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: TextFormField(
      controller: c,
      readOnly: true,
      onTap: pick,
      validator: _required,
      decoration: InputDecoration(labelText: label, suffixIcon: Icon(icon)),
    ),
  );

  Future<String> _send() async {
    final reply = await widget.store.post('/reservations', {
      'name': _name.text.trim(),
      'phone': _phoneNumber.text.trim(),
      'date': _date.text,
      'time': _time.text,
      'guests': _guests,
      'note': _note.text.trim(),
    });
    for (final c in [_note, _date, _time]) {
      c.clear();
    }
    final ref = reply['ref'] == null ? '' : ' Reference: ${reply['ref']}.';
    return 'Request sent. The restaurant will confirm it.$ref';
  }

  @override
  Widget build(BuildContext context) => AppPage(
    store: widget.store,
    maxWidth: 560,
    slivers: [
      SliverToBoxAdapter(
        child: Form(
          key: formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Heading('Book a table'),
              const Padding(
                padding: EdgeInsets.only(bottom: 16),
                child: Text(
                  'Tell us when you are coming. We phone you to confirm.',
                ),
              ),
              _field('Your name', _name, autofill: [AutofillHints.name]),
              _field(
                'Phone',
                _phoneNumber,
                maxLength: 20,
                keyboard: TextInputType.phone,
                autofill: [AutofillHints.telephoneNumber],
                validator: _phone,
              ),
              _picker('Date', _date, Icons.calendar_today_rounded, _pickDate),
              _picker('Time', _time, Icons.schedule_rounded, _pickTime),
              Row(
                children: [
                  const Expanded(child: Text('Guests')),
                  IconButton.outlined(
                    tooltip: 'Fewer guests',
                    onPressed: _guests > 1
                        ? () => setState(() => _guests--)
                        : null,
                    icon: const Icon(Icons.remove_rounded),
                  ),
                  SizedBox(
                    width: 48,
                    child: Text('$_guests', textAlign: TextAlign.center),
                  ),
                  IconButton.outlined(
                    tooltip: 'More guests',
                    onPressed: _guests < 50
                        ? () => setState(() => _guests++)
                        : null,
                    icon: const Icon(Icons.add_rounded),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _field(
                'Note (optional)',
                _note,
                maxLength: 300,
                lines: 2,
                validator: null,
              ),
              sendButton('Send request', () => submit(_send)),
              const PrivacyNote(),
            ],
          ),
        ),
      ),
    ],
  );
}

class VisitPage extends StatefulWidget {
  const VisitPage({super.key, required this.store});

  final Store store;

  @override
  State<VisitPage> createState() => _VisitPageState();
}

class _VisitPageState extends State<VisitPage> with _Submits {
  final _name = TextEditingController();
  final _phoneNumber = TextEditingController();
  final _message = TextEditingController();

  @override
  void dispose() {
    for (final c in [_name, _phoneNumber, _message]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<String> _send() async {
    await widget.store.post('/contact', {
      'name': _name.text.trim(),
      'phone': _phoneNumber.text.trim(),
      'message': _message.text.trim(),
    });
    _message.clear();
    return 'Message sent.';
  }

  Widget _link(IconData icon, String title, String subtitle, Uri uri) =>
      Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Card(
          child: ListTile(
            leading: Icon(icon, color: indigo),
            title: Text(title),
            subtitle: Text(subtitle),
            onTap: () => openLink(context, uri),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final s = widget.store.settings;
    return AppPage(
      store: widget.store,
      maxWidth: 560,
      slivers: [
        SliverToBoxAdapter(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Heading('Visit us'),
              if (s.hours.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Text(s.hours),
                ),
              if (s.address.isNotEmpty)
                _link(
                  Icons.map_rounded,
                  'Directions',
                  s.address,
                  Uri.https('www.google.com', '/maps/search/', {
                    'api': '1',
                    'query': '${s.name}, ${s.address}',
                  }),
                ),
              if (phoneTel.isNotEmpty)
                _link(
                  Icons.call_rounded,
                  'Call',
                  phoneTel,
                  Uri(scheme: 'tel', path: phoneTel),
                ),
              if (s.whatsapp.isNotEmpty)
                _link(
                  Icons.chat_rounded,
                  'WhatsApp',
                  'Chat with us',
                  Uri.https('wa.me', '/${s.whatsapp}'),
                ),
              const Heading('Send a message'),
              Form(
                key: formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _field('Your name', _name, autofill: [AutofillHints.name]),
                    _field(
                      'Phone',
                      _phoneNumber,
                      maxLength: 20,
                      keyboard: TextInputType.phone,
                      autofill: [AutofillHints.telephoneNumber],
                      validator: _phone,
                    ),
                    _field('Message', _message, maxLength: 1000, lines: 4),
                    sendButton('Send message', () => submit(_send)),
                    const PrivacyNote(),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
