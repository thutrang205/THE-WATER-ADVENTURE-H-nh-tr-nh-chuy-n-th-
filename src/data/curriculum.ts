export type ScreenId =
  | 'portal'
  | 'guide'
  | 'map'
  | 'mission-1'
  | 'mission-2'
  | 'mission-3'
  | 'mission-4'
  | 'final'
  | 'victory'
  | 'worksheet';

export type MascotMood =
  | 'happy'
  | 'curious'
  | 'thinking'
  | 'sad'
  | 'cheering'
  | 'encouraging';

export interface PredictionChoice {
  id: string;
  text: string;
  correct: boolean;
}

export interface MissionChoice {
  id: string;
  text: string;
  correct: boolean;
}

export interface MissionConfig {
  id: 1 | 2 | 3 | 4;
  landName: string;
  title: string;
  process: string;
  shortDesc: string;
  badgeName: string;
  badgeIcon: string;
  pieceName: string;
  diagram: { from: string; arrow: string; to: string };
  // Bước 1: Khám phá tình huống
  storyPrompt: string;
  storyGoal: string;
  // Bước 2: Dự đoán (không tiết lộ đúng/sai ngay)
  predictionQuestion: string;
  predictionChoices: PredictionChoice[];
  predictionSavedMsg: string;
  // Bước 3 & 4: Hướng dẫn thao tác & Thực hành
  guideActionTitle: string;
  guideActionSay: string;
  // Bước 5: Quan sát
  observeSay: string;
  // Bước 6: Giải thích (gợi ý 3 mức khi sai)
  obsQuestion: {
    q: string;
    choices: MissionChoice[];
    hints: [string, string, string];
    successSay: string;
  };
  // Bước 7: Kết luận (cậu tự chọn câu kết luận rồi tớ khái quát)
  conclusionPrompt: string;
  conclusionOptions: string[];
  conclusionCorrectIdx: number;
  conclusion: string;
  conclusionSay: string;
  // Bước 8: Thử thách vận dụng (gợi ý 3 mức khi sai)
  appChallenge: {
    q: string;
    choices: MissionChoice[];
    hints: [string, string, string];
    explain: string;
  };
}

export const STEP_LABELS = [
  '1. Khám phá tình huống',
  '2. Dự đoán',
  '3. Hướng dẫn thao tác',
  '4. Thực hành',
  '5. Quan sát',
  '6. Giải thích',
  '7. Kết luận',
  '8. Thử thách vận dụng',
];

export const MISSIONS: Record<1 | 2 | 3 | 4, MissionConfig> = {
  1: {
    id: 1,
    landName: 'Vùng đất Nóng Chảy',
    title: 'Giải cứu viên đá',
    process: 'Sự nóng chảy',
    shortDesc: 'Tìm cách giúp viên đá tan ra để giải cứu bạn Giọt Nước nhỏ.',
    badgeName: 'Huy hiệu Mặt Trời',
    badgeIcon: '☀️',
    pieceName: 'Mảnh 1: Nóng chảy',
    diagram: { from: '🧊 RẮN', arrow: 'NÓNG CHẢY (+ Nhiệt)', to: '💧 LỎNG' },
    storyPrompt:
      'Ôi không! Một người bạn của tớ đang bị kẹt trong khối băng lạnh. Cậu giúp tớ giải cứu bạn ấy nhé!',
    storyGoal: 'Mục tiêu: Tìm vị trí phù hợp để viên đá tan chảy thành nước lỏng.',
    predictionQuestion:
      'Theo cậu, điều gì sẽ xảy ra nếu viên đá được đặt dưới ánh nắng mặt trời?',
    predictionChoices: [
      { id: 'a', text: 'Viên đá tan chảy thành nước', correct: true },
      { id: 'b', text: 'Viên đá biến ngay thành khói', correct: false },
      { id: 'c', text: 'Viên đá đóng cứng và lớn hơn', correct: false },
    ],
    predictionSavedMsg:
      'Tớ đã ghi lại dự đoán của cậu rồi! Giờ chúng mình cùng thử nghiệm trên mô hình 3D xem sao nhé!',
    guideActionTitle: 'Kéo viên đá 3D đến ô Ánh nắng',
    guideActionSay:
      'Cậu thử kéo viên đá 3D đến vị trí có ánh nắng màu vàng xem nào!',
    observeSay:
      'Tớ thấy viên đá đang nhỏ dần và tạo thành vũng nước rồi đấy! Cậu quan sát kỹ nhé!',
    obsQuestion: {
      q: 'Sau khi quan sát thí nghiệm, điều gì đã xảy ra với viên đá khi nhận nhiệt từ ánh nắng?',
      choices: [
        { id: 'a', text: 'Viên đá nhỏ dần và chuyển thành nước lỏng', correct: true },
        { id: 'b', text: 'Viên đá cứng hơn và giữ nguyên kích thước', correct: false },
        { id: 'c', text: 'Viên đá biến mất ngay không để lại nước', correct: false },
      ],
      hints: [
        'Không sao đâu, cậu thử nhìn kỹ lại đĩa đựng viên đá ở ô Ánh nắng xem nào!',
        'Cậu có thấy khối băng vuông nhỏ lại và tạo thành vũng nước màu xanh bên dưới không?',
        'Tớ bật mí nhỏ nhé: nước đá đã chuyển từ thể rắn sang thể lỏng chảy trên đĩa đấy!',
      ],
      successSay: 'Tuyệt quá! Viên đá nhận nhiệt đã nhỏ dần và tan chảy thành nước lỏng rồi!',
    },
    conclusionPrompt: 'Từ thí nghiệm vừa rồi, cậu hãy chọn kết luận đúng nhất về sự nóng chảy:',
    conclusionOptions: [
      'Khi nhận nhiệt, nước ở thể rắn chuyển sang thể lỏng gọi là sự nóng chảy.',
      'Khi gặp lạnh, nước ở thể rắn chuyển ngay thành hơi nước.',
      'Khi nhận nhiệt, viên đá trở nên cứng và to hơn.',
    ],
    conclusionCorrectIdx: 0,
    conclusion:
      'Khi nhận nhiệt, nước ở thể rắn chuyển sang thể lỏng. Quá trình này gọi là sự nóng chảy.',
    conclusionSay: 'Đúng rồi! Cậu nhớ nhé: nước chuyển từ thể rắn sang thể lỏng khi nhận nhiệt gọi là sự nóng chảy!',
    appChallenge: {
      q: 'Trời nóng bức, bạn Nam muốn viên đá trong cốc nước chanh tan nhanh hơn để uống mát ngay. Bạn Nam nên làm gì?',
      choices: [
        { id: 'a', text: 'Đặt cốc vào trong ngăn đá tủ lạnh', correct: false },
        { id: 'b', text: 'Đặt ở nơi ấm áp hoặc khuấy đều ngoài trời', correct: true },
        { id: 'c', text: 'Bọc kín cốc trong hộp giữ lạnh', correct: false },
      ],
      hints: [
        'Không sao đâu! Cậu nghĩ xem để đá tan nhanh thì viên đá cần nhận thêm nhiệt hay mất nhiệt?',
        'Ngăn đá và hộp giữ lạnh đều rất lạnh — liệu có giúp đá tan nhanh hơn được không nhỉ?',
        'Gợi ý nhỏ cho cậu nè: nơi ấm áp và việc khuấy đều giúp truyền nhiệt cho viên đá nhanh hơn đấy!',
      ],
      explain:
        'Chính xác! Nơi ấm áp hoặc khuấy đều giúp viên đá nhận nhiệt nhanh nên nóng chảy nhanh hơn!',
    },
  },
  2: {
    id: 2,
    landName: 'Vùng đất Bay Hơi',
    title: 'Cứu những chiếc áo ướt',
    process: 'Sự bay hơi',
    shortDesc: 'Giúp ba chiếc áo ướt trên dây phơi 3D khô nhanh nhất.',
    badgeName: 'Huy hiệu Gió Nắng',
    badgeIcon: '🌬️',
    pieceName: 'Mảnh 2: Bay hơi',
    diagram: { from: '💧 LỎNG', arrow: 'BAY HƠI', to: '🫧 KHÍ (Hơi nước)' },
    storyPrompt:
      'Những chiếc áo vừa giặt xong còn ướt sũng nước! Cậu cùng tớ tìm cách phơi để áo mau khô nhất nhé!',
    storyGoal: 'Mục tiêu: Thử nghiệm ánh nắng và gió để làm nước trên áo bay hơi nhanh.',
    predictionQuestion:
      'Theo cậu, cách nào giúp những chiếc áo ướt khô nhanh hơn?',
    predictionChoices: [
      { id: 'a', text: 'Phơi nơi có ánh nắng và gió thổi', correct: true },
      { id: 'b', text: 'Gấp gọn áo lại vào bóng râm ẩm', correct: false },
      { id: 'c', text: 'Tưới thêm nước lạnh lên áo', correct: false },
    ],
    predictionSavedMsg:
      'Tớ đã lưu dự đoán của cậu rồi! Giờ chúng mình ra sân phơi 3D để kiểm chứng nha!',
    guideActionTitle: 'Kéo áo ướt ra vùng Nắng hoặc trước Quạt gió',
    guideActionSay:
      'Cậu thử kéo chiếc Áo Hồng từ bóng râm sang vùng Ánh nắng hoặc trước Quạt gió xem nào!',
    observeSay:
      'Tớ thấy giọt nước trên áo đang nhỏ dần và độ khô tăng lên rồi! Nhớ nhé: hơi nước thể khí hoàn toàn vô hình!',
    obsQuestion: {
      q: 'Vì sao nước trên những chiếc áo ướt lại dần biến mất khi phơi dưới nắng gió?',
      choices: [
        { id: 'a', text: 'Nước lỏng chuyển thành hơi nước (thể khí) bay vào không khí', correct: true },
        { id: 'b', text: 'Nước biến thành làn khói trắng dày đặc', correct: false },
        { id: 'c', text: 'Vải áo uống hết nước vào trong mãi mãi', correct: false },
      ],
      hints: [
        'Không sao đâu! Cậu thử nhớ xem ánh nắng và gió đã làm gì với những giọt nước trên áo?',
        'Nước từ thể lỏng trên mặt vải đã chuyển sang thể nào để đi vào không khí xung quanh nhỉ?',
        'Gợi ý nhỏ cho cậu: hơi nước ở thể khí hoàn toàn vô hình (không phải khói trắng) và bay vào không khí đấy!',
      ],
      successSay: 'Tuyệt quá! Nước lỏng trên áo đã chuyển thành hơi nước vô hình bay vào không khí rồi!',
    },
    conclusionPrompt: 'Sau khi quan sát sân phơi, cậu hãy chọn câu kết luận đúng về sự bay hơi:',
    conclusionOptions: [
      'Nước ở thể lỏng chuyển thành thể khí (hơi nước vô hình) gọi là sự bay hơi.',
      'Nước trên áo biến thành những viên đá nhỏ rồi rơi xuống đất.',
      'Sự bay hơi chỉ xảy ra khi đặt quần áo trong bóng râm kín gió.',
    ],
    conclusionCorrectIdx: 0,
    conclusion:
      'Nước ở thể lỏng chuyển thành thể khí (hơi nước vô hình) gọi là sự bay hơi. Nắng ấm và gió giúp bay hơi nhanh hơn.',
    conclusionSay: 'Chuẩn luôn! Nắng ấm và gió thổi giúp nước lỏng bay hơi nhanh thành hơi nước vô hình!',
    appChallenge: {
      q: 'Sau cơn mưa, trên sân trường có nhiều vũng nước. Vì sao khi trời hửng nắng và có gió, các vũng nước lại khô dần?',
      choices: [
        { id: 'a', text: 'Vì nước trong vũng đã bay hơi thành khí vào không khí', correct: true },
        { id: 'b', text: 'Vì nước biến thành đá rồi tan đi', correct: false },
        { id: 'c', text: 'Vì mặt đất đóng băng toàn bộ sân trường', correct: false },
      ],
      hints: [
        'Cậu thử nghĩ xem vũng nước trên sân đang ở thể gì ban đầu nhé?',
        'Khi trời nắng ấm và có gió thổi, nước lỏng biến đổi theo quá trình nào mà chúng mình vừa học?',
        'Gợi ý nhỏ nè: nước lỏng nhận nhiệt từ nắng và nhờ gió nên bay hơi thành hơi nước vào không khí đấy!',
      ],
      explain:
        'Xuất sắc! Nắng làm nước ấm lên và gió giúp nước lỏng trên sân bay hơi nhanh thành hơi nước!',
    },
  },
  3: {
    id: 3,
    landName: 'Vùng đất Ngưng Tụ',
    title: 'Truy tìm giọt nước bí ẩn',
    process: 'Sự ngưng tụ',
    shortDesc: 'Phóng đại cốc nước đá 3D để tìm xem giọt nước ngoài thành cốc từ đâu ra.',
    badgeName: 'Huy hiệu Kính Lúp',
    badgeIcon: '🔍',
    pieceName: 'Mảnh 3: Ngưng tụ',
    diagram: { from: '🫧 KHÍ (Hơi nước)', arrow: 'NGƯNG TỤ (Gặp lạnh)', to: '💧 LỎNG' },
    storyPrompt:
      'Kỳ lạ quá! Tớ đặt cốc nước đá lạnh trên bàn, lát sau ngoài thành cốc lại ướt đầy giọt nước. Chúng từ đâu ra vậy nhỉ?',
    storyGoal: 'Mục tiêu: Dùng kính lúp 3D kiểm tra nguồn gốc các giọt nước bên ngoài thành cốc.',
    predictionQuestion:
      'Theo cậu, những giọt nước bên ngoài thành cốc nước lạnh từ đâu mà có?',
    predictionChoices: [
      { id: 'a', text: 'Nước trong cốc thấm qua thành thủy tinh ra ngoài', correct: false },
      { id: 'b', text: 'Hơi nước trong không khí gặp thành cốc lạnh tạo thành giọt nước', correct: true },
      { id: 'c', text: 'Các giọt nước tự nhiên sinh ra từ hư không', correct: false },
    ],
    predictionSavedMsg:
      'Tớ ghi lại dự đoán của cậu rồi! Giờ chúng mình cùng dùng kính lúp 3D soi thật kỹ nhé!',
    guideActionTitle: 'Nhấp vào Kính lúp 3D để soi thành cốc',
    guideActionSay:
      'Cậu thử nhấp vào chiếc Kính lúp 3D cạnh cốc nước để soi thật gần thành cốc xem nào!',
    observeSay:
      'Cậu nhìn kỹ kìa: mực nước trong cốc KHÔNG vơi đi! Hơi nước ngoài không khí chạm thành cốc 4°C đang tụ thành giọt nước đấy!',
    obsQuestion: {
      q: 'Những giọt nước bên ngoài thành cốc có phải do nước trong cốc thấm ra không?',
      choices: [
        { id: 'a', text: 'Không! Hơi nước trong không khí gặp thành cốc lạnh chuyển thành giọt nước', correct: true },
        { id: 'b', text: 'Có! Nước đá lạnh có thể xuyên qua thủy tinh', correct: false },
        { id: 'c', text: 'Chỉ do mặt bàn bị ướt sẵn từ trước', correct: false },
      ],
      hints: [
        'Không sao đâu! Cậu thử bấm đổi sang “Nước thường (26°C)” xem ngoài thành cốc còn giọt nước không nhé!',
        'Nếu nước thấm qua thủy tinh thì mực nước trong cốc phải vơi đi, nhưng cậu có thấy nó vơi không?',
        'Gợi ý nhỏ cho cậu: hơi nước vô hình trong không khí gặp bề mặt cốc lạnh đã biến thành giọt nước lỏng đấy!',
      ],
      successSay: 'Tuyệt vời! Cậu đã phát hiện ra hơi nước vô hình gặp lạnh ngưng tụ thành giọt nước rồi!',
    },
    conclusionPrompt: 'Từ điều cậu vừa quan sát, hãy chọn kết luận đúng về sự ngưng tụ:',
    conclusionOptions: [
      'Hơi nước (thể khí) khi gặp bề mặt lạnh chuyển thành giọt nước (thể lỏng) gọi là sự ngưng tụ.',
      'Nước lỏng trong cốc thủy tinh luôn tự thấm ra ngoài.',
      'Hơi nước gặp nóng sẽ biến ngay thành nước đá.',
    ],
    conclusionCorrectIdx: 0,
    conclusion:
      'Hơi nước trong không khí (thể khí) khi gặp bề mặt lạnh sẽ chuyển thành các giọt nước nhỏ (thể lỏng). Quá trình này gọi là sự ngưng tụ.',
    conclusionSay: 'Chính xác! Cậu nhớ nhé: hơi nước gặp lạnh chuyển thành nước lỏng gọi là sự ngưng tụ!',
    appChallenge: {
      q: 'Khi lấy một chai nước mát từ tủ lạnh ra đặt trên bàn, vì sao một lát sau vỏ chai lại ướt đẫm những giọt nước?',
      choices: [
        { id: 'a', text: 'Vì chai nước bị nứt nhiều lỗ nhỏ li ti', correct: false },
        { id: 'b', text: 'Vì hơi nước trong không khí gặp vỏ chai lạnh đã ngưng tụ thành giọt', correct: true },
        { id: 'c', text: 'Vì nước bên trong chai bay hơi xuyên qua nắp chai', correct: false },
      ],
      hints: [
        'Cậu thử nghĩ xem vỏ chai nhựa hay thủy tinh kín hay hở nhé?',
        'Không khí xung quanh bàn có chứa hơi nước vô hình không nhỉ?',
        'Gợi ý nhỏ: khi hơi nước trong không khí chạm vào vỏ chai lạnh, quá trình ngưng tụ sẽ tạo thành giọt nước!',
      ],
      explain:
        'Quá giỏi! Vỏ chai lạnh làm hơi nước vô hình trong không khí mất nhiệt và ngưng tụ thành giọt nước lỏng!',
    },
  },
  4: {
    id: 4,
    landName: 'Vùng đất Đông Đặc',
    title: 'Chế tạo những viên đá',
    process: 'Sự đông đặc',
    shortDesc: 'Rót nước lỏng vào khay 3D và làm lạnh trong tủ đông thành viên đá.',
    badgeName: 'Huy hiệu Băng Giá',
    badgeIcon: '❄️',
    pieceName: 'Mảnh 4: Đông đặc',
    diagram: { from: '💧 LỎNG', arrow: 'ĐÔNG ĐẶC (Làm lạnh)', to: '🧊 RẮN' },
    storyPrompt:
      'Mảnh bản đồ cuối cùng nằm ở phòng chế tạo đá! Tớ mới có bình nước lỏng thôi, cậu giúp tớ biến nước thành đá viên nhé!',
    storyGoal: 'Mục tiêu: Rót nước vào khay 3D và đặt vào ngăn đông dưới 0°C để tạo thành đá rắn.',
    predictionQuestion:
      'Theo cậu, để nước lỏng biến thành những viên đá cứng, chúng mình cần làm gì?',
    predictionChoices: [
      { id: 'a', text: 'Đổ nước vào khay và đặt vào ngăn đông tủ lạnh', correct: true },
      { id: 'b', text: 'Đặt khay nước dưới ánh nắng gay gắt', correct: false },
      { id: 'c', text: 'Đặt khay nước gần bếp đang đun nóng', correct: false },
    ],
    predictionSavedMsg:
      'Tớ đã ghi lại dự đoán của cậu rồi! Giờ chúng mình vào phòng chế tạo đá 3D để tự tay làm thử nhé!',
    guideActionTitle: 'Rót nước vào khay rồi đưa lên Ngăn đông',
    guideActionSay:
      'Trước hết cậu nhấp vào Bình nước 3D để rót đầy khay, rồi kéo khay lên Ngăn đông tủ lạnh màu xanh nhé!',
    observeSay:
      'Nhiệt kế đang tụt xuống dưới 0°C rồi! Cậu nhìn 6 ô nước trong khay đang kết tinh thành đá rắn kìa!',
    obsQuestion: {
      q: 'Điều gì xảy ra khi nước lỏng được làm lạnh đến nhiệt độ thích hợp (từ 0°C trở xuống)?',
      choices: [
        { id: 'a', text: 'Nước lỏng chuyển dần thành nước đá ở thể rắn', correct: true },
        { id: 'b', text: 'Nước lỏng chuyển ngay thành hơi nước', correct: false },
        { id: 'c', text: 'Nước vẫn mãi ở thể lỏng dù lạnh đến -20°C', correct: false },
      ],
      hints: [
        'Không sao đâu! Cậu nhìn kỹ 6 ô trong khay sau khi nhiệt kế xuống dưới 0°C xem nào!',
        'Nước lỏng màu xanh ban đầu trong khay giờ đã cứng lại thành khối hình gì nhỉ?',
        'Gợi ý nhỏ cho cậu: khi lạnh từ 0°C trở xuống, nước lỏng chuyển sang thể rắn thành những viên đá cứng đấy!',
      ],
      successSay: 'Hoan hô! Nước lỏng gặp lạnh sâu đã đông đặc hoàn toàn thành những viên đá rắn rồi!',
    },
    conclusionPrompt: 'Từ thí nghiệm tạo đá vừa rồi, cậu hãy chọn kết luận đúng về sự đông đặc:',
    conclusionOptions: [
      'Nước ở thể lỏng được làm lạnh (từ 0°C trở xuống) chuyển thành thể rắn gọi là sự đông đặc.',
      'Nước ở thể rắn tan ra khi gặp nhiệt độ ấm áp gọi là sự đông đặc.',
      'Nước lỏng không bao giờ có thể biến thành thể rắn.',
    ],
    conclusionCorrectIdx: 0,
    conclusion:
      'Nước ở thể lỏng chuyển thành thể rắn khi được làm lạnh đến điều kiện thích hợp (từ 0°C trở xuống). Quá trình này gọi là sự đông đặc.',
    conclusionSay: 'Tuyệt vời! Nước lỏng gặp lạnh dưới 0°C chuyển thành thể rắn gọi là sự đông đặc!',
    appChallenge: {
      q: 'Mẹ đổ nước lọc vào khay rồi cất vào ngăn đông tủ lạnh. Sáng hôm sau lấy ra, vì sao nước trong khay đã biến thành những viên đá cứng?',
      choices: [
        { id: 'a', text: 'Vì nước lỏng gặp lạnh sâu trong ngăn đông đã đông đặc thành thể rắn', correct: true },
        { id: 'b', text: 'Vì nước đã nóng chảy thành khay đá', correct: false },
        { id: 'c', text: 'Vì hơi nước đã bay hơi khỏi tủ lạnh', correct: false },
      ],
      hints: [
        'Cậu thử nhớ xem trong ngăn đông tủ lạnh nhiệt độ rất cao hay rất thấp (âm độ C)?',
        'Quá trình chuyển từ thể lỏng sang thể rắn khi làm lạnh gọi là gì nhỉ?',
        'Gợi ý nhỏ cho cậu: nước lỏng mất nhiệt trong ngăn đông nên xảy ra sự đông đặc thành đá rắn đấy!',
      ],
      explain:
        'Xuất sắc! Nhiệt độ âm trong ngăn đông khiến nước lỏng đông đặc thành những viên đá rắn chắc!',
    },
  },
};

export const PAIR_DATA = [
  { id: 'melting', label: '🔥 Nóng chảy', target: 'Rắn → Lỏng' },
  { id: 'evaporation', label: '💧 Bay hơi', target: 'Lỏng → Khí' },
  { id: 'condensation', label: '🫧 Ngưng tụ', target: 'Khí → Lỏng' },
  { id: 'freezing', label: '❄️ Đông đặc', target: 'Lỏng → Rắn' },
];

export const PHENOMENA_DATA = [
  {
    id: 'p1',
    text: '1. Kem que để ngoài bàn một lúc thì bị chảy nước.',
    answer: 'Nóng chảy',
    explain: 'Kem (rắn) nhận nhiệt nóng từ không khí và nóng chảy thành chất lỏng.',
  },
  {
    id: 'p2',
    text: '2. Nước lau sàn nhà khô ráo sau vài phút bật quạt.',
    answer: 'Bay hơi',
    explain: 'Lớp nước mỏng trên sàn chuyển thành hơi nước vô hình vào không khí.',
  },
  {
    id: 'p3',
    text: '3. Buổi sáng sớm có những giọt sương đọng trên lá cây.',
    answer: 'Ngưng tụ',
    explain: 'Hơi nước trong không khí ban đêm gặp lá cây lạnh đã ngưng tụ thành giọt nước.',
  },
  {
    id: 'p4',
    text: '4. Đổ nước vào túi nhỏ đặt trong ngăn đá qua đêm thành đá viên.',
    answer: 'Đông đặc',
    explain: 'Nước lỏng được làm lạnh dưới 0°C nên đông đặc thành thể rắn.',
  },
  {
    id: 'p5',
    text: '5. Mặt gương phòng tắm bị mờ vì bám đầy giọt nước nhỏ khi tắm nước ấm.',
    answer: 'Ngưng tụ',
    explain: 'Hơi nước ấm gặp mặt gương lạnh hơn đã ngưng tụ thành các giọt nước li ti.',
  },
];

export const QUIZ_DATA = [
  {
    q: 'Câu 1: Nước có thể tồn tại ở những thể nào?',
    choices: [
      'Thể rắn, thể lỏng và thể khí',
      'Chỉ thể lỏng và thể rắn',
      'Thể lỏng và thể khói',
    ],
    correctIdx: 0,
    explain: 'Nước tồn tại ở 3 thể: rắn (nước đá), lỏng (nước uống) và khí (hơi nước vô hình).',
  },
  {
    q: 'Câu 2: Quá trình nước chuyển từ thể rắn sang thể lỏng gọi là gì?',
    choices: ['Sự đông đặc', 'Sự nóng chảy', 'Sự ngưng tụ'],
    correctIdx: 1,
    explain: 'Khi nhận nhiệt, nước đá ở thể rắn tan thành thể lỏng gọi là sự nóng chảy.',
  },
  {
    q: 'Câu 3: Phát biểu nào sau đây ĐÚNG về hơi nước?',
    choices: [
      'Hơi nước là làn khói trắng dày đặc',
      'Hơi nước ở thể khí là vô hình, mắt thường không nhìn thấy',
      'Hơi nước chỉ có trong tủ lạnh',
    ],
    correctIdx: 1,
    explain:
      'Hơi nước ở thể khí hoàn toàn vô hình! Những làn mây hay sương mù nhìn thấy được thực chất là các giọt nước nhỏ li ti.',
  },
  {
    q: 'Câu 4: Điều kiện nào giúp quần áo ướt bay hơi và khô nhanh nhất?',
    choices: [
      'Gấp gọn vào chỗ tối, kín gió',
      'Phơi trải rộng ở nơi có nắng ấm và gió thổi',
      'Nhúng thêm vào chậu nước lạnh',
    ],
    correctIdx: 1,
    explain: 'Ánh nắng cung cấp nhiệt và gió thổi giúp các hạt nước bay hơi nhanh hơn.',
  },
  {
    q: 'Câu 5: Khi làm lạnh nước lỏng xuống dưới 0°C trong ngăn đông, hiện tượng gì xảy ra?',
    choices: ['Sự bay hơi', 'Sự ngưng tụ', 'Sự đông đặc'],
    correctIdx: 2,
    explain: 'Nước lỏng gặp lạnh sâu chuyển thành thể rắn gọi là sự đông đặc.',
  },
];

export interface WorksheetData {
  name: string;
  prediction: string;
  observations: string;
  results: string;
  conclusion: string;
  learned: string;
  example: string;
}

export interface AppState {
  currentScreen: ScreenId;
  soundOn: boolean;
  score: number;
  completedMissions: number[];
  // 0..7 representing Bước 1..8
  missionStep: Record<1 | 2 | 3 | 4, number>;
  predictions: Record<1 | 2 | 3 | 4, string | null>;
  predictionCustom: Record<1 | 2 | 3 | 4, string>;
  actionDone: Record<1 | 2 | 3 | 4, boolean>;
  observeDone: Record<1 | 2 | 3 | 4, boolean>;
  obsSolved: Record<1 | 2 | 3 | 4, boolean>;
  conclusionSolved: Record<1 | 2 | 3 | 4, boolean>;
  appSolved: Record<1 | 2 | 3 | 4, boolean>;
  finalStep: number;
  mapAssembled: boolean;
  matchPairsDone: boolean;
  phenomenaAnswers: Record<string, string>;
  quizAnswers: Record<number, number>;
  quizSubmitted: boolean;
  worksheet: WorksheetData;
}

export const STORAGE_KEY = 'water_explorers_v3_split';

export const DEFAULT_STATE: AppState = {
  currentScreen: 'portal',
  soundOn: true,
  score: 0,
  completedMissions: [],
  missionStep: { 1: 0, 2: 0, 3: 0, 4: 0 },
  predictions: { 1: null, 2: null, 3: null, 4: null },
  predictionCustom: { 1: '', 2: '', 3: '', 4: '' },
  actionDone: { 1: false, 2: false, 3: false, 4: false },
  observeDone: { 1: false, 2: false, 3: false, 4: false },
  obsSolved: { 1: false, 2: false, 3: false, 4: false },
  conclusionSolved: { 1: false, 2: false, 3: false, 4: false },
  appSolved: { 1: false, 2: false, 3: false, 4: false },
  finalStep: 0,
  mapAssembled: false,
  matchPairsDone: false,
  phenomenaAnswers: {},
  quizAnswers: {},
  quizSubmitted: false,
  worksheet: {
    name: '',
    prediction: '',
    observations: '',
    results: '',
    conclusion: '',
    learned: '',
    example: '',
  },
};

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      missionStep: { ...DEFAULT_STATE.missionStep, ...(parsed.missionStep || {}) },
      predictions: { ...DEFAULT_STATE.predictions, ...(parsed.predictions || {}) },
      predictionCustom: { ...DEFAULT_STATE.predictionCustom, ...(parsed.predictionCustom || {}) },
      actionDone: { ...DEFAULT_STATE.actionDone, ...(parsed.actionDone || {}) },
      observeDone: { ...DEFAULT_STATE.observeDone, ...(parsed.observeDone || {}) },
      obsSolved: { ...DEFAULT_STATE.obsSolved, ...(parsed.obsSolved || {}) },
      conclusionSolved: { ...DEFAULT_STATE.conclusionSolved, ...(parsed.conclusionSolved || {}) },
      appSolved: { ...DEFAULT_STATE.appSolved, ...(parsed.appSolved || {}) },
      worksheet: { ...DEFAULT_STATE.worksheet, ...(parsed.worksheet || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveAppState(s: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage errors
  }
}

/* =========================================================
   WEB AUDIO SFX + OPTIONAL VIETNAMESE VOICE READOUT
   ========================================================= */
let audioCtx: AudioContext | null = null;

function playTone(
  enabled: boolean,
  freq: number,
  duration = 0.14,
  type: OscillatorType = 'sine',
  delay = 0
) {
  if (!enabled) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  } catch {
    // Ignore audio errors
  }
}

export const SFX = {
  click: (on: boolean) => playTone(on, 540, 0.065, 'sine'),
  splash: (on: boolean) => {
    playTone(on, 640, 0.08, 'sine', 0);
    playTone(on, 880, 0.11, 'sine', 0.06);
  },
  success: (on: boolean) => {
    playTone(on, 523.25, 0.12, 'triangle', 0);
    playTone(on, 659.25, 0.12, 'triangle', 0.09);
    playTone(on, 783.99, 0.22, 'triangle', 0.18);
  },
  tryAgain: (on: boolean) => {
    playTone(on, 330, 0.14, 'sine', 0);
    playTone(on, 275, 0.16, 'sine', 0.1);
  },
  victory: (on: boolean) => {
    [523, 659, 784, 1046].forEach((f, i) => playTone(on, f, 0.22, 'triangle', i * 0.1));
  },
};

export function speakGuidance(text: string, soundOn: boolean): void {
  if (!soundOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/[“”"]/g, ''));
    utter.lang = 'vi-VN';
    utter.rate = 1.02;
    utter.pitch = 1.1;
    window.speechSynthesis.speak(utter);
  } catch {
    // Graceful no-op if speech synthesis unavailable
  }
}

export function getContextualHints(screen: ScreenId, missionStep: number): string[] {
  if (screen === 'portal' || screen === 'guide') {
    return [
      'Cậu nhấn nút “Bắt đầu phiêu lưu” để làm quen với 4 bước thám hiểm nhé!',
      'Ở màn Hướng dẫn, cậu bấm vào từng bệ 3D để tớ nhảy tới giới thiệu cho cậu nghe!',
      'Chúng mình cùng thu thập đủ 4 mảnh ghép bản đồ từ 4 vùng đất 3D nhé!',
    ];
  }
  if (screen === 'map') {
    return [
      'Cậu nhấp trực tiếp vào hòn đảo đang sáng trên bản đồ 3D để tớ nhảy tới nhé!',
      'Hoàn thành từng nhiệm vụ để mở cầu sang hòn đảo tiếp theo đấy.',
      'Đủ 4/4 mảnh sẽ mở Thử thách tổng kết siêu hấp dẫn!',
    ];
  }
  if (screen.startsWith('mission-')) {
    const id = Number(screen.replace('mission-', '')) as 1 | 2 | 3 | 4;
    const m = MISSIONS[id];
    if (missionStep <= 1) {
      return [
        `Cậu đọc tình huống ở ${m.landName} và chọn điều cậu dự đoán sẽ xảy ra nhé!`,
        'Dự đoán là nêu suy nghĩ ban đầu của cậu — chưa cần đúng ngay đâu!',
        'Chọn một đáp án (hoặc viết ý kiến) rồi bấm xác nhận để mở phần thực hành 3D.',
      ];
    }
    if (missionStep === 2 || missionStep === 3) {
      return [
        m.guideActionSay,
        'Cậu tìm vòng tròn sáng vàng và mũi tên nhấp nhô trong khung cảnh 3D bên trái để biết vật cần kéo/chạm nhé!',
        'Khi cậu thực hiện đúng thao tác với vật thể 3D, mô phỏng sẽ tự động bắt đầu ngay!',
      ];
    }
    if (missionStep === 4) {
      return [
        'Cậu quan sát kỹ vật thể 3D thay đổi theo thời gian (kích thước, giọt nước, nhiệt kế) nhé!',
        'Cậu có thể bấm “Tạm dừng” để nhìn thật kỹ hoặc “Làm lại” để thử thêm các vùng khác.',
        'Khi hiện tượng diễn ra hoàn tất, cậu sẽ sang bước Giải thích!',
      ];
    }
    if (missionStep === 5) return m.obsQuestion.hints;
    if (missionStep === 6) {
      return [
        'Cậu đọc lại hiện tượng vừa quan sát được nhé!',
        `Nhớ xem nước chuyển từ ${m.diagram.from} sang ${m.diagram.to} như thế nào.`,
        m.conclusion,
      ];
    }
    if (missionStep === 7) return m.appChallenge.hints;
  }
  return [
    'Tớ nhắc cậu 4 quá trình: Nóng chảy (Rắn→Lỏng), Bay hơi (Lỏng→Khí), Ngưng tụ (Khí→Lỏng), Đông đặc (Lỏng→Rắn).',
    'Hơi nước ở thể khí là vô hình, không phải khói trắng đâu nhé!',
    'Không sao nếu chọn nhầm, tớ luôn có gợi ý để cậu thử lại!',
  ];
}
