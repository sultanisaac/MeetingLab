export const marketingCopyId = {
  hero: {
    eyebrow: 'JAKARTA PUSAT · MENTENG · KEBON SIRIH · THAMRIN',
    headline: 'Alamat Jakarta Pusat. Ruang meeting Anda. Satu login.',
    subheadline:
      'MeetingLab bekerja secepat software, bukan sewa kantor konvensional. Pilih paket Virtual Office Jakarta Pusat, booking ruang meeting per jam (WIB), otomatisasi tagihan Xendit, dan pantau setiap surat atau paket dari satu portal.',
    primaryCta: 'Booking ruang',
    secondaryCta: 'Lihat paket',
  },
  stats: [
    { value: 1240, suffix: '+', label: 'Meeting terlaksana tahun ini' },
    { value: 320, suffix: '', label: 'PT & CV terdaftar aktif' },
    { value: 99.4, suffix: '%', label: 'SLA pencatatan surat <1 jam' },
    { value: 3, suffix: '', label: 'Hub strategis Jakarta Pusat' },
  ],
  services: [
    {
      code: 'LAB-01',
      title: 'Virtual Office & Domisili',
      description:
        'Alamat bisnis komersial resmi di Menteng, Kebon Sirih, atau Thamrin lengkap dengan surat keterangan domisili gedung, dukungan OSS/NIB, dan kesiapan PKP.',
      href: '/virtual-office',
      cta: 'Lihat Virtual Office',
    },
    {
      code: 'LAB-02',
      title: 'Ruang Meeting per Jam',
      description:
        'Sewa Focus Pod kedap suara, Boardroom 8 orang, Pitch Theater, hingga Event Lab 40 orang per 30 menit (WIB)—dengan diskon member 20% dan kuota jam bulanan.',
      href: '/rooms',
      cta: 'Lihat semua ruangan',
    },
    {
      code: 'LAB-03',
      title: 'Mailroom & Paket Digital',
      description:
        'Tak perlu lagi mengejar resepsionis lewat WhatsApp. Setiap surat DJP, token bank, dan paket kurir langsung memicu notifikasi portal dengan 1 klik scan PDF atau kirim GoSend.',
      href: '/portal/mail',
      cta: 'Lihat alur mailroom',
    },
  ],
  howItWorks: [
    {
      step: '01',
      code: 'PAKET',
      title: 'Pilih paket Jakarta Anda',
      description:
        'Pilih Starter Address, Business, atau Enterprise Lab—bulanan atau tahunan (gratis 2 bulan)—atau booking ruang langsung tanpa langganan.',
    },
    {
      step: '02',
      code: 'BOOK',
      title: 'Kunci slot 30 menit (WIB)',
      description:
        'Pantau ketersediaan live di Menteng, Kebon Sirih, dan Thamrin. Pilih jam berurutan, gunakan kuota bulanan Anda, dan tambahkan kopi atau paket AV.',
    },
    {
      step: '03',
      code: 'BAYAR',
      title: 'Bayar & perpanjang otomatis via Xendit',
      description:
        'Bayar instan melalui QRIS, Virtual Account BCA/Mandiri/BNI/BRI, e-wallet, atau kartu. Invoice lengkap dengan PPN 11% terbit otomatis.',
    },
    {
      step: '04',
      code: 'SINYAL',
      title: 'Kelola surat, kuota & dokumen di satu login',
      description:
        'Terima notifikasi surat masuk secara real-time, minta scan PDF 300 DPI, unduh surat domisili, ubah jadwal ruang, dan pantau tagihan dari Portal Tenant.',
    },
  ],
  testimonials: [
    {
      quote:
        'Sebelum pakai MeetingLab, tim finance kami harus chat tiga nomor WhatsApp berbeda cuma untuk cek surat DJP. Sekarang surat langsung masuk portal dalam 15 menit lengkap dengan tombol scan.',
      author: 'Dimas Pratama',
      role: 'Co-Founder & COO',
      company: 'PT Nusantara Kreatif Digital',
      location: 'Kebon Sirih',
    },
    {
      quote:
        'Kami mengadakan review investor tiga menit dari MRT Bundaran HI tanpa harus menyewa kantor 300 m². Kuota 8 jam paket Business dan diskon member 20% langsung balik modal di minggu kedua.',
      author: 'Clara Tanuwijaya',
      role: 'Managing Partner',
      company: 'PT Prana Kapital Ventura',
      location: 'Thamrin',
    },
    {
      quote:
        'Mengurus domisili Menteng untuk klien korporat dulu identik dengan tumpukan invoice kertas. Auto-renewal Xendit dan kuitansi PDF instan membuat tim legal ops kami jauh lebih ringkas.',
      author: 'Ayu Kusumawardhani',
      role: 'Senior Partner',
      company: 'PT Mahardika Konsultan Hukum',
      location: 'Menteng',
    },
  ],
  faqs: [
    {
      q: 'Apakah alamat MeetingLab bisa digunakan untuk pendirian PT, CV, atau pengajuan PKP?',
      a: 'Bisa. Seluruh 3 hub Jakarta Pusat kami (Menteng, Kebon Sirih, Thamrin) berada di gedung perkantoran berzonasi komersial. Paket Business dan Enterprise Lab mencakup Surat Keterangan Domisili Gedung; Enterprise Lab menambahkan dukungan dokumen PKP dan ruang survei.',
    },
    {
      q: 'Bagaimana cara kerja kuota jam meeting dan diskon member 20%?',
      a: 'Setiap paket Virtual Office sudah termasuk jam meeting bulanan (2 jam Starter, 8 jam Business, 20 jam Enterprise Lab). Saat checkout, Anda bisa memakai sisa kuota per 30 menit. Kelebihan jam otomatis dikenakan tarif member 20% lebih hemat.',
    },
    {
      q: 'Apa yang terjadi saat surat pajak, token bank, atau paket datang untuk perusahaan saya?',
      a: 'Resepsionis lobi kami mencatat item di MeetingLab Admin lengkap dengan foto amplop, pengirim, dan resi. Tim Anda langsung menerima notifikasi portal dan email—lalu tinggal pilih scan PDF, kirim GoSend, atau ambil di lobi.',
    },
    {
      q: 'Bagaimana sistem mencegah double-booking saat checkout?',
      a: 'Begitu Anda masuk tahap pembayaran, MeetingLab mengunci setiap slot 30 menit secara eksklusif di Redis selama 10 menit dengan timer hitung mundur. Pengguna lain tidak bisa memesan slot yang sama selama Anda menyelesaikan pembayaran.',
    },
    {
      q: 'Bisakah pindah dari bulanan ke tahunan atau upgrade paket kapan saja?',
      a: 'Bisa. Langganan tahunan memberi gratis 2 bulan (10x harga bulanan). Anda bisa upgrade, downgrade, atau ganti siklus langsung di Portal → Billing lengkap dengan pratinjau prorata.',
    },
  ],
} as const;

