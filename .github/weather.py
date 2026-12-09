# 기상청 단기예보로 청주(흥덕구) 날씨를 받아 weather.json 으로 저장
import json, os, urllib.request, urllib.parse
from datetime import datetime, timedelta, timezone

KEY = os.environ.get('KMA_KEY', '').strip()
if '%' in KEY:  # Encoding 키를 넣었으면 풀어서 씀
    KEY = urllib.parse.unquote(KEY)
NX, NY = 68, 107
BASE = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/'
KST = timezone(timedelta(hours=9))
now = datetime.now(KST)


def call(op, d, t):
    q = urllib.parse.urlencode({'serviceKey': KEY, 'pageNo': 1, 'numOfRows': 1000, 'dataType': 'JSON',
                                'base_date': d, 'base_time': t, 'nx': NX, 'ny': NY})
    with urllib.request.urlopen(BASE + op + '?' + q, timeout=30) as r:
        j = json.loads(r.read().decode('utf-8'))
    return j['response']['body']['items']['item']


# 1) 지금 날씨(초단기실황): 매시 정각 자료가 40분쯤 나옴
b = now - timedelta(minutes=45)
ncst = call('getUltraSrtNcst', b.strftime('%Y%m%d'), b.strftime('%H00'))
N = {x['category']: x['obsrValue'] for x in ncst}

# 2) 오늘 예보: 02시 발표에 오늘 최저·최고가 들어 있음
today = now.strftime('%Y%m%d')
if now.hour < 3:
    y = now - timedelta(days=1)
    d0, t0 = y.strftime('%Y%m%d'), '2300'
else:
    d0, t0 = today, '0200'
F = call('getVilageFcst', d0, t0)

# 최신 발표(하늘·강수확률은 최신 값으로)
slots = [2, 5, 8, 11, 14, 17, 20, 23]
c = now - timedelta(minutes=15)
h = max([s for s in slots if s <= c.hour], default=None)
if h is None:
    c = c - timedelta(days=1)
    h = 23
try:
    L = call('getVilageFcst', c.strftime('%Y%m%d'), '%02d00' % h)
except Exception:
    L = F

def pick(items, cat):
    return [x for x in items if x['category'] == cat and x['fcstDate'] == today]

tmn = pick(F, 'TMN')
tmx = pick(F, 'TMX')
hh = now.strftime('%H00')
pops = [int(x['fcstValue']) for x in pick(L, 'POP') if x['fcstTime'] >= hh] or [int(x['fcstValue']) for x in pick(F, 'POP')]
skyv = [x for x in pick(L, 'SKY') if x['fcstTime'] >= hh] or pick(F, 'SKY')
ptyv = [x for x in pick(L, 'PTY') if x['fcstTime'] >= hh]

SKY = {'1': '맑음', '3': '구름많음', '4': '흐림'}
PTY = {'1': '비', '2': '비/눈', '3': '눈', '4': '소나기', '5': '빗방울', '6': '빗방울·눈날림', '7': '눈날림'}

pty_now = str(N.get('PTY', '0')).split('.')[0]
sky = PTY.get(pty_now) or (SKY.get(str(skyv[0]['fcstValue'])) if skyv else '')
later = [PTY[str(x['fcstValue'])] for x in ptyv if str(x['fcstValue']) in PTY]

out = {
    'date': now.strftime('%Y-%m-%d'),
    'temp': float(N['T1H']) if 'T1H' in N else None,
    'sky': sky,
    'min': float(tmn[0]['fcstValue']) if tmn else None,
    'max': float(tmx[0]['fcstValue']) if tmx else None,
    'pop': max(pops) if pops else None,
    'rain': later[0] if later else '',
    'at': now.strftime('%H:%M'),
    'place': '청주 흥덕구',
    'src': '기상청',
}
with open('weather.json', 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False)
print(out)
