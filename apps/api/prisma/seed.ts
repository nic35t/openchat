import { PrismaClient, PlaceCategory, DataSource } from '@prisma/client';

const prisma = new PrismaClient();

const places = [
  { id: 'POI_GYEONGBOK', name: '경복궁', category: PlaceCategory.palace, source: DataSource.seoul_api, sourceId: '경복궁', lat: 37.5796, lng: 126.9770, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_CHANGDEOK', name: '창덕궁', category: PlaceCategory.palace, source: DataSource.seoul_api, sourceId: '창덕궁', lat: 37.5794, lng: 126.9910, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_DEOKSU', name: '덕수궁', category: PlaceCategory.palace, source: DataSource.seoul_api, sourceId: '덕수궁', lat: 37.5658, lng: 126.9751, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_CHANGGYEONG', name: '창경궁', category: PlaceCategory.palace, source: DataSource.seoul_api, sourceId: '창경궁', lat: 37.5787, lng: 126.9948, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_YEOUIDO_PARK', name: '여의도한강공원', category: PlaceCategory.park, source: DataSource.seoul_api, sourceId: '여의도한강공원', lat: 37.5284, lng: 126.9326, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_TTUKSEOM_PARK', name: '뚝섬한강공원', category: PlaceCategory.park, source: DataSource.seoul_api, sourceId: '뚝섬한강공원', lat: 37.5311, lng: 127.0662, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_BANPO_PARK', name: '반포한강공원', category: PlaceCategory.park, source: DataSource.seoul_api, sourceId: '반포한강공원', lat: 37.5094, lng: 126.9966, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_JAMSIL_PARK', name: '잠실한강공원', category: PlaceCategory.park, source: DataSource.seoul_api, sourceId: '잠실한강공원', lat: 37.5178, lng: 127.0832, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_WORLDCUP_PARK', name: '월드컵공원', category: PlaceCategory.park, source: DataSource.seoul_api, sourceId: '월드컵공원', lat: 37.5684, lng: 126.8977, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_OLYMPIC_PARK', name: '올림픽공원', category: PlaceCategory.park, source: DataSource.seoul_api, sourceId: '올림픽공원', lat: 37.5202, lng: 127.1212, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_SEOUL_FOREST', name: '서울숲', category: PlaceCategory.park, source: DataSource.seoul_api, sourceId: '서울숲', lat: 37.5444, lng: 127.0374, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_BUKSEOUL', name: '북서울꿈의숲', category: PlaceCategory.park, source: DataSource.seoul_api, sourceId: '북서울꿈의숲', lat: 37.6208, lng: 127.0408, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_BORAMAE', name: '보라매공원', category: PlaceCategory.park, source: DataSource.seoul_api, sourceId: '보라매공원', lat: 37.4935, lng: 126.9156, isOutdoor: true, hasStrollerAccess: true },
  { id: 'POI_LOTTEWORLD', name: '롯데월드', category: PlaceCategory.theme, source: DataSource.sk_puzzle, sourceId: 'P10017', lat: 37.5111, lng: 127.0980, isOutdoor: false, hasNursing: true, hasKidsRestroom: true, hasStore: true },
  { id: 'POI_EVERLAND', name: '에버랜드', category: PlaceCategory.theme, source: DataSource.sk_puzzle, sourceId: 'P10018', lat: 37.2942, lng: 127.2024, isOutdoor: true, hasNursing: true, hasKidsRestroom: true, hasStore: true },
  { id: 'POI_SEOULLAND', name: '서울랜드', category: PlaceCategory.theme, source: DataSource.sk_puzzle, sourceId: 'P10019', lat: 37.4344, lng: 127.0202, isOutdoor: true, hasKidsRestroom: true, hasStore: true },
  { id: 'POI_KIDZANIA', name: '키자니아 서울', category: PlaceCategory.theme, source: DataSource.sk_puzzle, sourceId: 'P10020', lat: 37.5133, lng: 127.0586, isOutdoor: false, hasNursing: true, hasKidsRestroom: true, hasStore: true },
  { id: 'POI_NATIONAL_MUSEUM', name: '국립중앙박물관', category: PlaceCategory.museum, source: DataSource.seoul_api, sourceId: '국립중앙박물관', lat: 37.5209, lng: 126.9806, isOutdoor: false, hasNursing: true, hasStrollerAccess: true, hasKidsRestroom: true },
  { id: 'POI_WAR_MEMORIAL', name: '전쟁기념관', category: PlaceCategory.museum, source: DataSource.seoul_api, sourceId: '전쟁기념관', lat: 37.5345, lng: 126.9773, isOutdoor: false, hasStrollerAccess: true },
  { id: 'POI_CHILDREN_PARK', name: '서울어린이대공원', category: PlaceCategory.museum, source: DataSource.seoul_api, sourceId: '서울어린이대공원', lat: 37.5481, lng: 127.0826, isOutdoor: true, hasNursing: true, hasStrollerAccess: true, hasKidsRestroom: true, hasStore: true },
  { id: 'POI_COEX', name: '코엑스', category: PlaceCategory.shopping, source: DataSource.both, sourceId: '코엑스', lat: 37.5126, lng: 127.0590, isOutdoor: false, hasNursing: true, hasStrollerAccess: true, hasKidsRestroom: true, hasStore: true },
  { id: 'POI_STARFIELD', name: '스타필드 하남', category: PlaceCategory.shopping, source: DataSource.sk_puzzle, sourceId: 'P10021', lat: 37.5453, lng: 127.2241, isOutdoor: false, hasNursing: true, hasStrollerAccess: true, hasKidsRestroom: true, hasStore: true },
  { id: 'POI_HYUNDAI', name: '더현대 서울', category: PlaceCategory.shopping, source: DataSource.sk_puzzle, sourceId: 'P10022', lat: 37.5257, lng: 126.9282, isOutdoor: false, hasNursing: true, hasStrollerAccess: true, hasKidsRestroom: true, hasStore: true },
  { id: 'POI_LOTTE_MALL', name: '롯데월드몰', category: PlaceCategory.shopping, source: DataSource.sk_puzzle, sourceId: 'P10023', lat: 37.5131, lng: 127.1025, isOutdoor: false, hasNursing: true, hasStrollerAccess: true, hasKidsRestroom: true, hasStore: true },
  { id: 'POI_COEX_AQUA', name: '코엑스 아쿠아리움', category: PlaceCategory.aquarium, source: DataSource.sk_puzzle, sourceId: 'P10024', lat: 37.5118, lng: 127.0594, isOutdoor: false, hasNursing: true, hasStrollerAccess: true, hasKidsRestroom: true },
  { id: 'POI_SEOUL_ZOO', name: '서울대공원 동물원', category: PlaceCategory.aquarium, source: DataSource.seoul_api, sourceId: '서울대공원', lat: 37.4275, lng: 127.0168, isOutdoor: true, hasNursing: true, hasStrollerAccess: true, hasKidsRestroom: true, hasStore: true },
  { id: 'POI_63_AQUA', name: '63빌딩 아쿠아리움', category: PlaceCategory.aquarium, source: DataSource.sk_puzzle, sourceId: 'P10025', lat: 37.5197, lng: 126.9402, isOutdoor: false, hasStrollerAccess: true },
];

async function main() {
  console.log('Seeding places...');
  for (const place of places) {
    await prisma.place.upsert({
      where: { id: place.id },
      update: {},
      create: {
        id: place.id,
        name: place.name,
        category: place.category,
        source: place.source,
        sourceId: place.sourceId,
        lat: place.lat,
        lng: place.lng,
        isOutdoor: place.isOutdoor,
        hasNursing: place.hasNursing ?? false,
        hasStrollerAccess: place.hasStrollerAccess ?? false,
        hasKidsRestroom: place.hasKidsRestroom ?? false,
        hasStore: place.hasStore ?? false,
      },
    });
  }
  console.log(`Seeded ${places.length} places.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
