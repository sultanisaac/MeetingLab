import { ImageResponse } from 'next/og';

export const alt = 'MeetingLab — Virtual Office & Meeting Rooms in Central Jakarta';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#1F3947',
          color: '#FFFFFF',
          padding: '64px',
          fontFamily: 'sans-serif',
          border: '16px solid #162733',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '20px',
              height: '20px',
              borderRadius: '9999px',
              backgroundColor: '#FDC417',
            }}
          />
          <span
            style={{
              fontSize: '26px',
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#FDC417',
            }}
          >
            MEETINGLAB · CENTRAL JAKARTA
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ fontSize: '64px', fontWeight: 800, lineHeight: 1.08 }}>
            Your Jakarta address. Your meeting room. One login.
          </div>
          <div style={{ fontSize: '28px', color: '#E9EBED' }}>
            Menteng · Kebon Sirih · Thamrin — Hourly rooms in WIB, Xendit billing, digital mailroom.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '22px',
            color: '#ADB5BD',
            borderTop: '1px solid #596772',
            paddingTop: '24px',
          }}
        >
          <span>Virtual Office from Rp 350.000/mo</span>
          <span style={{ color: '#FDC417', fontWeight: 700 }}>Book the room. Seal the deal.</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
