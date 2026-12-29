/**
 * 智能障礙歷史年表 — 試算表工具
 * 安裝方式見 sheet/安裝說明.md。貼進「擴充功能 → Apps Script」的 Code.gs。
 * 提供選單「年表」、一份 Google 問卷（其他人填寫後寫入「附件」分頁，「顯示」是「否」；你看過改成「是」才會公開），
 * 以及一個可分享的表單網址（進階，需部署為網頁應用程式）。
 * 表單以部署者（試算表擁有者）的身分執行：上傳的檔案存進擁有者的雲端硬碟，以通關密語保護。
 */

var EVENT_SHEET = '事件';
var MEDIA_SHEET = '附件';
var EVENT_HEADERS = ['編號', '顯示', '類型', '日期', '日期精確度', '標題', '完整說明', '備註', '易讀介紹', '資料來源', '精選理由', '剪報序號', '填寫人',
  '轉折點', '發生了什麼', '為什麼重要', '圖片', '圖片替代文字', '白話標題'];
var MEDIA_HEADERS = ['編號', '顯示', '事件編號', '種類', '標題', '連結', '圖說', '替代文字', '內文', '逐字稿', '來源與授權', '填寫人', '新增時間', '說的人', '長度', '縮圖', '手語影片'];
var TRACKS = ['當事人故事', '智力測驗', '適應行為量表', '法規與鑑定', '剪報', '研究', '學生人數'];
var PRECISIONS = ['日', '月', '年', '年代'];
var SPEAKERS = ['智能障礙者', '教育工作者'];
var KINDS = ['照片', '剪報', '錄音', '影片', '文字'];
var FOLDER_NAME = '年表附件';
var SUBFOLDERS = {'照片': '圖片', '剪報': '圖片', '錄音': '錄音', '影片': '影片'};
var MAX_UPLOAD_BYTES = 30 * 1024 * 1024;

// 初次設定時寫入「事件」分頁的現有事件。由 source/build.py 自動更新，請勿手動修改這一行。
var SEED_EVENTS = /*SEED_START*/[{"編號": "n0", "顯示": "是", "類型": "剪報", "日期": "1962-01-15", "日期精確度": "日", "標題": "幼獅社", "完整說明": "中央日報 1962.01.15 的報導。用詞：白痴／低能；主要觀點：期待正常化/健全主義。", "備註": "", "易讀介紹": "", "資料來源": "中央日報，1962-01-15", "精選理由": "資料裡最早的一篇剪報", "剪報序號": "0"}, {"編號": "n2", "顯示": "是", "類型": "剪報", "日期": "1964-07-15", "日期精確度": "日", "標題": "設班 教育局告家長書", "完整說明": "中央日報 1964.07.15 的報導。用詞：智能不足；主要觀點：無。", "備註": "", "易讀介紹": "", "資料來源": "中央日報，1964-07-15", "精選理由": "「智能不足」這個詞第一次出現在剪報裡", "剪報序號": "2"}, {"編號": "n18", "顯示": "是", "類型": "剪報", "日期": "1967-09-25", "日期精確度": "日", "標題": "特教法草案", "完整說明": "中央日報 1967.09.25 的報導。用詞：白痴／低能、智能不足；主要觀點：倡議。", "備註": "", "易讀介紹": "", "資料來源": "中央日報，1967-09-25", "精選理由": "分類為「政策公告及回應—立法」", "剪報序號": "18"}, {"編號": "b1", "顯示": "是", "類型": "適應行為量表", "日期": "1970", "日期精確度": "年代", "標題": "引進文蘭社會成熟量表", "完整說明": "引進文蘭社會成熟量表。", "備註": "未建立國內常模。", "易讀介紹": "1970 年代，臺灣開始用一份美國的評量。\n它看孩子在生活中會做哪些事。\n可是那時候，還沒有用臺灣孩子的資料來比較。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "r0", "顯示": "是", "類型": "研究", "日期": "1971", "日期精確度": "年", "標題": "第一篇研究", "完整說明": "426 篇研究文獻裡，最早的一篇發表於 1971 年，研究設計是量化研究。", "備註": "", "易讀介紹": "1971 年，臺灣有了第一篇關於智能障礙的研究。\n1970 年代的研究很少，只有 7 篇。", "資料來源": "研究文獻編碼表", "精選理由": "資料裡最早的研究", "剪報序號": ""}, {"編號": "n23", "顯示": "是", "類型": "剪報", "日期": "1971-09-21", "日期精確度": "日", "標題": "教局呼籲就學 增班", "完整說明": "聯合報 1971.09.21 的報導。用詞：智能不足；主要觀點：家長拒絕標籤。", "備註": "", "易讀介紹": "", "資料來源": "聯合報，1971-09-21", "精選理由": "主要觀點「家長拒絕標籤」第一次出現", "剪報序號": "23"}, {"編號": "n26", "顯示": "是", "類型": "剪報", "日期": "1973-06-09", "日期精確度": "日", "標題": "展現學生作品", "完整說明": "聯合報 1973.06.09 的報導。用詞：智能不足；主要觀點：肯定障礙者(學習能力、成就)。", "備註": "", "易讀介紹": "", "資料來源": "聯合報，1973-06-09", "精選理由": "主要觀點「肯定障礙者」第一次出現", "剪報序號": "26"}, {"編號": "n37", "顯示": "是", "類型": "剪報", "日期": "1978-10-02", "日期精確度": "日", "標題": "佳音韻療育中心", "完整說明": "中央日報 1978.10.02 的報導。用詞：智能障礙；主要觀點：家人/專業人員犧牲奉獻。", "備註": "", "易讀介紹": "", "資料來源": "中央日報，1978-10-02", "精選理由": "「智能障礙」這個詞第一次出現在剪報裡", "剪報序號": "37"}, {"編號": "q1", "顯示": "是", "類型": "智力測驗", "日期": "1979", "日期精確度": "年", "標題": "WISC-R 修訂完成", "完整說明": "台灣完成魏克斯勒兒童智力量表（WISC-R）的修訂。", "備註": "適逢特教興盛，個別智力測驗列為甄選學生的項目之一（陳美芳，1985）。", "易讀介紹": "1979 年，臺灣完成兒童智力測驗的修訂版。\n學校用它來了解學生。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "l1", "顯示": "是", "類型": "法規與鑑定", "日期": "1981", "日期精確度": "年", "標題": "福利法明定鑑定工具", "完整說明": "殘障福利法施行細則明定智力量表或適應行為量表為鑑定智能不足兒童的工具（張德榮、徐享良，1986）。", "備註": "", "易讀介紹": "1981 年，法律寫清楚：\n要用智力測驗或生活能力的評量，判斷是不是智能障礙。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "rd4", "顯示": "是", "類型": "研究", "日期": "1982", "日期精確度": "年", "標題": "第一篇混合研究", "完整說明": "1982 年出現第一篇混合研究。整份資料共有 17 篇混合研究。", "備註": "", "易讀介紹": "1982 年，第一次有研究同時用數字和訪問來找答案。\n這種研究叫做「混合研究」，一共有 17 篇。", "資料來源": "研究文獻編碼表", "精選理由": "研究設計「混合研究」第一次出現", "剪報序號": ""}, {"編號": "b2", "顯示": "是", "類型": "適應行為量表", "日期": "1984", "日期精確度": "年", "標題": "文蘭適應行為量表", "完整說明": "文蘭社會成熟量表擴展為文蘭適應行為量表（VABS）第一版。", "備註": "", "易讀介紹": "1984 年，這份評量擴充成新的版本。\n它看一個人在生活上會不會做事，叫做「適應行為」。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "rd2", "顯示": "是", "類型": "研究", "日期": "1985", "日期精確度": "年", "標題": "第一篇質性研究", "完整說明": "1985 年出現第一篇質性研究。整份資料共有 63 篇質性研究。", "備註": "", "易讀介紹": "1985 年，第一次有研究去訪問人，聽他們說自己的故事。\n2000 年以後，這種研究才變多。", "資料來源": "研究文獻編碼表", "精選理由": "研究設計「質性研究」第一次出現", "剪報序號": ""}, {"編號": "n60", "顯示": "是", "類型": "剪報", "日期": "1985-02-13", "日期精確度": "日", "標題": "家長陳情", "完整說明": "聯合報 1985.02.13 的報導。用詞：智能不足；主要觀點：倡議。", "備註": "", "易讀介紹": "", "資料來源": "聯合報，1985-02-13", "精選理由": "家長陳情第一次出現在剪報裡", "剪報序號": "60"}, {"編號": "rt5", "顯示": "是", "類型": "研究", "日期": "1986", "日期精確度": "年", "標題": "第一篇權利意識研究", "完整說明": "1986 年出現第一篇以權利意識（包含性與自我倡議）為主題的研究。", "備註": "", "易讀介紹": "1986 年，第一次有研究談智能障礙者的權利。\n也是第一次有研究談「性」。", "資料來源": "研究文獻編碼表", "精選理由": "研究主題「權利意識」第一次出現", "剪報序號": ""}, {"編號": "b3", "顯示": "是", "類型": "適應行為量表", "日期": "1986-02", "日期精確度": "月", "標題": "引進修訂適應行為量表", "完整說明": "引進使用修訂適應行為量表（徐享良，1986）。", "備註": "以美國智能不足協會適應行為量表為藍本。", "易讀介紹": "1986 年，臺灣開始用一份新的評量。\n它看學生在生活中會做哪些事。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "l2", "顯示": "是", "類型": "法規與鑑定", "日期": "1987-03-25", "日期精確度": "日", "標題": "特教法細則分三類", "完整說明": "特殊教育法施行細則訂立。", "備註": "前項智能不足，依個別智力測驗之結果，分為左列三類：\n一、輕度智能不足：個別智力測驗之結果在平均數負三個標準差以上未達平均數負二個標準差。\n二、中度智能不足：個別智力測驗之結果在平均數負四個標準差以上未達平均數負三個標準差。\n三、重度智能不足：個別智力測驗之結果未達平均數負四個標準差。", "易讀介紹": "1987 年，法律依照智力測驗的分數，\n把智能障礙分成輕度、中度、重度三種。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "n87", "顯示": "是", "類型": "剪報", "日期": "1988-04-02", "日期精確度": "日", "標題": "歧視", "完整說明": "中國時報 1988.04.02 的報導。用詞：智能不足、智障、其他用詞；主要觀點：家長拒絕標籤。", "備註": "", "易讀介紹": "", "資料來源": "中國時報，1988-04-02", "精選理由": "「智障」這個詞第一次出現在剪報裡", "剪報序號": "87"}, {"編號": "l3", "顯示": "是", "類型": "法規與鑑定", "日期": "1990-01-12", "日期精確度": "日", "標題": "福利法改稱智能障礙者", "完整說明": "殘障福利法第三條將智能不足改稱為智能障礙者。", "備註": "", "易讀介紹": "1990 年，法律把舊的稱呼「智能不足」，\n改成「智能障礙者」。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "l4", "顯示": "是", "類型": "法規與鑑定", "日期": "1990-06", "日期精確度": "年", "標題": "第二次特殊學生普查", "完整說明": "第二次特殊學生普查。", "備註": "文蘭適應量表發展（簡式，配合普查之需）。", "易讀介紹": "1990 年，教育部第二次調查：\n有多少需要特殊教育的學生。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "q2", "顯示": "是", "類型": "智力測驗", "日期": "1991", "日期精確度": "年", "標題": "WISC-III 出版", "完整說明": "魏氏兒童智力測驗（WISC-III）第三版出版。", "備註": "", "易讀介紹": "1991 年，兒童智力測驗出了第三版。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "n118", "顯示": "是", "類型": "剪報", "日期": "1991-10-13", "日期精確度": "日", "標題": "優生保健法", "完整說明": "中國時報 1991.10.13 的報導。用詞：智障；主要觀點：優生保健。", "備註": "", "易讀介紹": "", "資料來源": "中國時報，1991-10-13", "精選理由": "分類為「政策公告及回應—立法」", "剪報序號": "118"}, {"編號": "l5", "顯示": "是", "類型": "法規與鑑定", "日期": "1997-04-22", "日期精確度": "日", "標題": "特教法改稱智能障礙", "完整說明": "特殊教育法第三條名詞修訂為智能障礙。", "備註": "", "易讀介紹": "1997 年，特殊教育法也改用「智能障礙」這個名稱。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "pm0", "顯示": "是", "類型": "學生人數", "日期": "1999", "日期精確度": "年", "標題": "衛福部統計起點", "完整說明": "1999 年底，全台領有身心障礙證明的智能障礙者 68,044 人。", "備註": "", "易讀介紹": "1999 年，臺灣有 68,044 位智能障礙者。\n之後人數慢慢變多。", "資料來源": "衛福部全台數據", "精選理由": "衛福部數據的第一年", "剪報序號": ""}, {"編號": "n319", "顯示": "是", "類型": "剪報", "日期": "1999-07-07", "日期精確度": "日", "標題": "裝傻免役爭議 倡議修兵役法", "完整說明": "中國時報 1999.07.07 的報導。用詞：智能不足；主要觀點：家長拒絕標籤。", "備註": "", "易讀介紹": "", "資料來源": "中國時報，1999-07-07", "精選理由": "分類為「政策公告及回應—修法」", "剪報序號": "319"}, {"編號": "n348", "顯示": "是", "類型": "剪報", "日期": "2001-04-05", "日期精確度": "日", "標題": "法扶 公設辯護人（智能障礙者也會受惠）", "完整說明": "聯合報 2001.04.05 的報導。用詞：智能障礙；主要觀點：無。", "備註": "", "易讀介紹": "", "資料來源": "聯合報，2001-04-05", "精選理由": "分類為「政策公告及回應—立法」", "剪報序號": "348"}, {"編號": "rd3", "顯示": "是", "類型": "研究", "日期": "2002", "日期精確度": "年", "標題": "第一篇行動研究", "完整說明": "2002 年出現第一篇行動研究。整份資料共有 18 篇行動研究。", "備註": "", "易讀介紹": "2002 年，第一次有老師在自己的教室裡做研究，\n一邊教、一邊改進。\n這種研究叫做「行動研究」。", "資料來源": "研究文獻編碼表", "精選理由": "研究設計「行動研究」第一次出現", "剪報序號": ""}, {"編號": "l6", "顯示": "是", "類型": "法規與鑑定", "日期": "2002-05-09", "日期精確度": "日", "標題": "鑑定標準訂立", "完整說明": "身心障礙及資賦優異學生鑑定標準訂立。", "備註": "本法第三條第二項第一款所稱智能障礙，指個人之智能發展較同年齡者明顯遲緩，且在學習及生活適應能力表現上有嚴重困難者；其鑑定標準如下：\n一、心智功能明顯低下或個別智力測驗結果未達平均數負二個標準差。\n二、學生在自我照顧、動作、溝通、社會情緒或學科學習等表現上較同年齡者有顯著困難情形。", "易讀介紹": "2002 年，政府寫下新的標準，用來判斷學生是不是智能障礙。\n要同時看智力，和學習、生活上的困難。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "q3", "顯示": "是", "類型": "智力測驗", "日期": "2003", "日期精確度": "年", "標題": "WISC-IV 英文版出版", "完整說明": "魏氏兒童智力量表英文第四版（WISC-IV）出版。", "備註": "", "易讀介紹": "2003 年，兒童智力測驗的英文第四版出版。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "b4", "顯示": "是", "類型": "適應行為量表", "日期": "2003", "日期精確度": "年", "標題": "社會適應表現檢核表", "完整說明": "社會適應表現檢核表出版（盧台華等，2003）。", "備註": "國內第一本以 AAMR 五大領域做分量表依據設計的適應行為量表（社會適應表現檢核表之信效度及其相關因素之研究）。", "易讀介紹": "2003 年，臺灣有了自己做的生活能力評量。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "rr3", "顯示": "是", "類型": "研究", "日期": "2003", "日期精確度": "年", "標題": "第一篇性教育介入研究", "完整說明": "2003 年出現第一篇性教育介入的研究。", "備註": "", "易讀介紹": "2003 年，第一次有研究去教智能障礙者認識「性」，\n再看看教得好不好。", "資料來源": "研究文獻編碼表", "精選理由": "權利議題「性教育介入」第一次出現", "剪報序號": ""}, {"編號": "b5", "顯示": "是", "類型": "適應行為量表", "日期": "2004", "日期精確度": "年", "標題": "文蘭中文編譯版出版", "完整說明": "文蘭第一版中文編譯版出版。", "備註": "", "易讀介紹": "2004 年，1984 年那份生活能力評量，出了中文翻譯版。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "rd5", "顯示": "是", "類型": "研究", "日期": "2005", "日期精確度": "年", "標題": "第一篇文獻回顧", "完整說明": "2005 年出現第一篇文獻回顧。整份資料共有 10 篇文獻回顧。", "備註": "", "易讀介紹": "2005 年，第一次有研究整理很多別人的研究。\n這種研究叫做「文獻回顧」。", "資料來源": "研究文獻編碼表", "精選理由": "研究設計「文獻回顧」第一次出現", "剪報序號": ""}, {"編號": "rr2", "顯示": "是", "類型": "研究", "日期": "2005", "日期精確度": "年", "標題": "第一篇自我倡議研究", "完整說明": "2005 年出現第一篇談自我倡議或自我決策的研究。", "備註": "", "易讀介紹": "2005 年，第一次有研究談「自我倡議」。\n意思是：智能障礙者自己說出想要什麼，自己做決定。", "資料來源": "研究文獻編碼表", "精選理由": "權利議題「自我倡議/自我決策」第一次出現", "剪報序號": ""}, {"編號": "rpk", "顯示": "是", "類型": "研究", "日期": "2006", "日期精確度": "年", "標題": "研究篇數最多的一年", "完整說明": "2006 年有 28 篇研究，是整份資料裡最多的一年。", "備註": "", "易讀介紹": "2006 年，是研究最多的一年，有 28 篇。", "資料來源": "研究文獻編碼表", "精選理由": "每年篇數的高峰", "剪報序號": ""}, {"編號": "pn0", "顯示": "是", "類型": "學生人數", "日期": "2008", "日期精確度": "年", "標題": "通報網學生人數起點", "完整說明": "2008 年，全台特教通報網的智能障礙學生 24,945 人。", "備註": "", "易讀介紹": "2008 年，全國學校裡有 24,945 位智能障礙學生。\n這是本站學生人數資料的第一年。", "資料來源": "通報網全台數據", "精選理由": "通報網數據的第一年", "剪報序號": ""}, {"編號": "n524", "顯示": "是", "類型": "剪報", "日期": "2009-05-03", "日期精確度": "日", "標題": "禁治產修法", "完整說明": "聯合晚報 2009.05.03 的報導。用詞：智能不足；主要觀點：倡議。", "備註": "", "易讀介紹": "", "資料來源": "聯合晚報，2009-05-03", "精選理由": "分類為「政策公告及回應—修法」", "剪報序號": "524"}, {"編號": "n537", "顯示": "是", "類型": "剪報", "日期": "2009-12-11", "日期精確度": "日", "標題": "健保給付牙科治療", "完整說明": "聯合報 2009.12.11 的報導。用詞：智能障礙；主要觀點：無。", "備註": "", "易讀介紹": "", "資料來源": "聯合報，2009-12-11", "精選理由": "分類為「政策公告及回應—修法」", "剪報序號": "537"}, {"編號": "pnk", "顯示": "是", "類型": "學生人數", "日期": "2010", "日期精確度": "年", "標題": "智能障礙學生人數最多", "完整說明": "2010 年 26,059 人，之後逐年減少。", "備註": "", "易讀介紹": "2010 年，全國學校裡的智能障礙學生最多，有 26,059 人。\n之後每年慢慢變少。", "資料來源": "通報網全台數據", "精選理由": "智能障礙學生人數的高峰", "剪報序號": ""}, {"編號": "n573", "顯示": "是", "類型": "剪報", "日期": "2011-08-29", "日期精確度": "日", "標題": "資源班飽和拒收輕度智障", "完整說明": "中國時報 2011.08.29 的報導。用詞：智障、智能障礙；主要觀點：無。", "備註": "", "易讀介紹": "", "資料來源": "中國時報，2011-08-29", "精選理由": "2010 年代第一篇招生、安置的報導", "剪報序號": "573"}, {"編號": "l7", "顯示": "是", "類型": "法規與鑑定", "日期": "2012-09-28", "日期精確度": "日", "標題": "鑑定標準修訂", "完整說明": "身心障礙及資賦優異學生鑑定標準修訂（第一次針對智能障礙修訂）。", "備註": "本法第三條第一款所稱智能障礙，指個人之智能發展較同年齡者明顯遲緩，且在學習及生活適應能力表現上有顯著困難者。\n前項所定智能障礙，其鑑定基準依下列各款規定：\n一、心智功能明顯低下或個別智力測驗結果未達平均數負二個標準差。\n二、學生在生活自理、動作與行動能力、語言與溝通、社會人際與情緒行為等任一向度及學科（領域）學習之表現較同年齡者有顯著困難情形。", "易讀介紹": "2012 年，判斷學生是不是智能障礙的標準修改了。\n要看的生活能力項目，寫得更清楚。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "pxl", "顯示": "是", "類型": "學生人數", "日期": "2013", "日期精確度": "年", "標題": "學習障礙學生人數超過智能障礙", "完整說明": "2013 年起，學習障礙學生（26,797 人）多於智能障礙學生（25,088 人）。", "備註": "", "易讀介紹": "2013 年，在全國的學校裡，\n學習障礙的學生，第一次比智能障礙的學生多。", "資料來源": "通報網全台數據", "精選理由": "學習障礙與智能障礙的人數交叉", "剪報序號": ""}, {"編號": "q4", "顯示": "是", "類型": "智力測驗", "日期": "2014", "日期精確度": "年", "標題": "WISC-V 英文版出版", "完整說明": "魏氏兒童智力量表英文第五版（WISC-V）出版。", "備註": "", "易讀介紹": "2014 年，兒童智力測驗的英文第五版出版。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "pm1", "顯示": "是", "類型": "學生人數", "日期": "2014", "日期精確度": "年", "標題": "智能障礙總人數破十萬", "完整說明": "2014 年底 100,588 人，第一次超過十萬人。到 2024 年底是 102,556 人。", "備註": "", "易讀介紹": "2014 年，臺灣的智能障礙者超過十萬人。", "資料來源": "衛福部全台數據", "精選理由": "衛福部數據第一次超過十萬人", "剪報序號": ""}, {"編號": "q5", "顯示": "是", "類型": "智力測驗", "日期": "2018-09", "日期精確度": "月", "標題": "WISC-V 中文版出版", "完整說明": "魏氏兒童智力量表中文第五版（WISC-V）出版。", "備註": "", "易讀介紹": "2018 年，新的兒童智力測驗中文版出版。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}, {"編號": "pxa", "顯示": "是", "類型": "學生人數", "日期": "2022", "日期精確度": "年", "標題": "自閉症學生人數超過智能障礙", "完整說明": "2022 年起，自閉症學生（18,853 人）多於智能障礙學生（17,608 人）。", "備註": "", "易讀介紹": "2022 年，在全國的學校裡，\n自閉症的學生，第一次比智能障礙的學生多。", "資料來源": "通報網全台數據", "精選理由": "自閉症與智能障礙的人數交叉", "剪報序號": ""}, {"編號": "n737", "顯示": "是", "類型": "剪報", "日期": "2022-08-12", "日期精確度": "日", "標題": "智障母誤棄嬰", "完整說明": "聯合報 2022.08.12 的報導。用詞：智能障礙；主要觀點：沈重負擔/同情憐憫。", "備註": "", "易讀介紹": "", "資料來源": "聯合報，2022-08-12", "精選理由": "資料裡最晚的一篇剪報", "剪報序號": "737"}, {"編號": "pt", "顯示": "是", "類型": "學生人數", "日期": "2023", "日期精確度": "年", "標題": "台北市特教學校智障學生減少", "完整說明": "台北市四所特教學校的智能障礙學生，從 2003 年 259 人減為 2023 年 83 人。", "備註": "", "易讀介紹": "臺北市有四所特殊教育學校。\n裡面的智能障礙學生，2003 年有 259 人，2023 年只剩 83 人。", "資料來源": "台北市年報", "精選理由": "台北市特教學校數據的頭尾", "剪報序號": ""}, {"編號": "pn1", "顯示": "是", "類型": "學生人數", "日期": "2024", "日期精確度": "年", "標題": "智能障礙學生人數", "完整說明": "2024 年 16,800 人，比高峰的 2010 年減少 36%。", "備註": "", "易讀介紹": "2024 年，全國學校裡的智能障礙學生有 16,800 人，\n比 2010 年少了很多。\n可是全臺灣的智能障礙者，還是有十萬人左右。", "資料來源": "通報網全台數據", "精選理由": "通報網數據的最後一年", "剪報序號": ""}, {"編號": "l8", "顯示": "是", "類型": "法規與鑑定", "日期": "2024-04-29", "日期精確度": "日", "標題": "鑑定辦法再修訂", "完整說明": "特殊教育學生及幼兒鑑定辦法（第二次針對智能障礙修訂）。", "備註": "原因說明：智能發展改成心智功能；修正第一項「學習及生活適應能力」為「適應行為及學業學習」（參考國際上評估工具為適應行為量表（adapted behavior），不僅限於生活適應）。\n本法第三條第一款所稱智能障礙，指個人在發展階段，其心智功能、適應行為及學業學習表現，較同年齡者有顯著困難。\n前項所定智能障礙，其鑑定基準依下列各款規定：\n一、心智功能明顯低下或個別智力測驗結果未達平均數負二個標準差。\n二、學生在生活自理、動作與行動能力、語言與溝通、社會人際與情緒行為等任一向度及學科（領域）學習之表現較同年齡者有顯著困難情形。", "易讀介紹": "2024 年，判斷學生是不是智能障礙的辦法又修改了。\n要看想事情的能力、生活能力和學習表現。", "資料來源": "智能障礙重大事件表", "精選理由": "", "剪報序號": ""}]/*SEED_END*/;

/* ---------- 選單 ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('年表')
    .addItem('建立 Google 問卷（給其他人填寫上傳）', 'createQuestionnaire')
    .addItem('把問卷更新成新版', 'upgradeQuestionnaire')
    .addItem('更新問卷的事件清單', 'refreshQuestionnaireEvents')
    .addItem('問卷網址', 'showQuestionnaireUrl')
    .addSeparator()
    .addItem('開啟表單（新增附件或事件）', 'showAttachmentForm')
    .addItem('表單網址（進階：需部署網頁應用程式）', 'showFormUrl')
    .addSeparator()
    .addItem('檢查資料', 'checkData')
    .addSeparator()
    .addItem('初次設定', 'setup')
    .addItem('設定表單密語', 'setPasscode')
    .addItem('指定附件資料夾（使用現有的雲端硬碟資料夾）', 'setFolder')
    .addToUi();
}

// 表單網址：部署為網頁應用程式後，任何人開啟這個網址都會看到表單。
function doGet() {
  var page = HtmlService.createHtmlOutputFromFile('Form').getContent().replace('<body>', '<body class="web">');
  return HtmlService.createHtmlOutput(page).setTitle('年表：新增內容')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function formUrl_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

// 檔案會存進「執行的人」的雲端硬碟，所以試算表內的表單只開給擁有者；其他人請用表單網址。
function showAttachmentForm() {
  var ui = SpreadsheetApp.getUi(), owner = SpreadsheetApp.getActiveSpreadsheet().getOwner();
  var me = Session.getEffectiveUser().getEmail();
  if (owner && me && owner.getEmail() !== me) {
    var url = formUrl_();
    ui.alert('請改用表單網址',
      '為了讓檔案存進試算表擁有者的雲端硬碟，請用表單網址上傳' + (url ? '：\n' + url : '（請向擁有者索取）。'), ui.ButtonSet.OK);
    return;
  }
  var html = HtmlService.createHtmlOutputFromFile('Form').setWidth(560).setHeight(680);
  ui.showModalDialog(html, '年表：新增內容');
}

function showFormUrl() {
  var ui = SpreadsheetApp.getUi(), url = formUrl_();
  var ready = !!PropertiesService.getScriptProperties().getProperty('passcode');
  if (!url) {
    ui.alert('還沒有表單網址',
      '請到「擴充功能 → Apps Script」，按右上角「部署 → 新增部署作業」，類型選「網頁應用程式」，\n執行身分選「我」，存取權選「任何擁有 Google 帳戶的使用者」，再按「部署」。', ui.ButtonSet.OK);
    return;
  }
  ui.alert('表單網址', url + '\n\n把這個網址和通關密語交給要上傳的人。' + (ready ? '' : '\n\n注意：還沒有設定密語，表單目前無法送出。請用「年表 → 設定表單密語」。'), ui.ButtonSet.OK);
}

function setPasscode() {
  var ui = SpreadsheetApp.getUi();
  var answer = ui.prompt('設定表單密語', '上傳的人要輸入這組密語才能送出。至少 6 個字，請勿使用其他地方的密碼。', ui.ButtonSet.OK_CANCEL);
  if (answer.getSelectedButton() !== ui.Button.OK) return;
  var code = answer.getResponseText().trim();
  if (!validPasscode(code)) { ui.alert('密語至少要 6 個字，請重新設定。'); return; }
  PropertiesService.getScriptProperties().setProperty('passcode', code);
  ui.alert('已設定密語。之後可隨時用同一個選單更換。');
}

function setFolder() {
  var ui = SpreadsheetApp.getUi();
  var answer = ui.prompt('指定附件資料夾',
    '貼上雲端硬碟資料夾的網址。之後表單上傳的檔案會存到這個資料夾（底下會自動建立「圖片」「錄音」）。\n\n' +
    '資料夾必須是「知道連結的任何人都可以檢視」，網站才讀得到裡面的檔案。', ui.ButtonSet.OK_CANCEL);
  if (answer.getSelectedButton() !== ui.Button.OK) return;
  var id = folderIdFromUrl(answer.getResponseText()), folder;
  if (!id) { ui.alert('看不出這是資料夾網址。請從雲端硬碟開啟資料夾後，複製網址列的網址。'); return; }
  try { folder = DriveApp.getFolderById(id); } catch (e) { ui.alert('無法開啟這個資料夾。請確認你的帳號有編輯權限。'); return; }
  PropertiesService.getDocumentProperties().setProperty('folderId', id);
  var note = '';
  try { folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
  catch (e) { note = '\n\n無法自動設為公開檢視，請擁有者從資料夾的「共用」手動設定。'; }
  ui.alert('已指定資料夾「' + folder.getName() + '」。' + note);
}

function checkPasscode_(given) {
  var stored = PropertiesService.getScriptProperties().getProperty('passcode');
  if (!stored) throw new Error('表單還沒有設定密語。請試算表擁有者用選單「年表 → 設定表單密語」。');
  if (!passcodeMatches(stored, given)) {
    Utilities.sleep(1500);
    throw new Error('密語不正確。');
  }
}

/* ---------- 不依賴 Google 服務的小工具（有單元測試） ---------- */

function nextId(prefix, existing) {
  var max = 0, pattern = new RegExp('^' + prefix + '(\\d+)$');
  existing.forEach(function (id) {
    var m = String(id).match(pattern);
    if (m) max = Math.max(max, Number(m[1]));
  });
  var n = String(max + 1);
  while (n.length < 3) n = '0' + n;
  return prefix + n;
}
function nextAttachmentId(existing) { return nextId('a', existing); }
function nextEventId(existing) { return nextId('e', existing); }

// 接受雲端硬碟資料夾的網址或 ID。
function folderIdFromUrl(value) {
  var text = String(value == null ? '' : value).trim();
  var m = text.match(/\/folders\/([\w-]{10,})/) || text.match(/[?&]id=([\w-]{10,})/) || text.match(/^([\w-]{20,})$/);
  return m ? m[1] : '';
}

function validPasscode(code) { return typeof code === 'string' && code.trim().length >= 6; }
function passcodeMatches(stored, given) {
  var a = String(stored), b = String(given == null ? '' : given).trim(), diff = a.length ^ b.length;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function validateEvent(form) {
  if (!form) return '沒有收到資料。';
  if (TRACKS.indexOf(form.track) < 0) return '請選擇類型。';
  var date = String(form.date || '').trim();
  if (!validDate(date)) return '日期請寫成 1984-12-17、1984-12 或 1984。';
  var p = date.split(/[-\/.]/).map(Number);
  if (p[0] < 1800 || p[0] > 2200 || (p[1] != null && (p[1] < 1 || p[1] > 12)) || (p[2] != null && (p[2] < 1 || p[2] > 31))) return '日期的年、月、日不合理，請再確認。';
  if (!String(form.title || '').trim()) return '請填寫標題。';
  return '';
}

function eventLabel(row) {
  var year = String(row['日期'] || '').slice(0, 4);
  return year + '｜' + row['標題'] + '（' + row['類型'] + '）';
}

function rowsToObjects(values) {
  var head = values[0].map(function (h) { return String(h).trim(); });
  return values.slice(1).map(function (r, i) {
    var o = {_row: i + 2};
    head.forEach(function (h, j) { if (h) o[h] = String(r[j] == null ? '' : r[j]).trim(); });
    return o;
  }).filter(function (o) { return head.some(function (h) { return h && o[h]; }); });
}

// 依標題列的順序排出一列，所以欄位被搬動過也不會寫錯位置。
function buildRow(headers, record) {
  return headers.map(function (h) {
    var key = String(h).trim();
    return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : '';
  });
}

function validDate(value) {
  return /^\d{4}([-\/.]\d{1,2}){0,2}$/.test(String(value).trim());
}

function validateAttachment(form) {
  if (!form || !form.eventId) return '請選擇事件。';
  if (KINDS.indexOf(form.kind) < 0) return '請選擇種類。';
  if (!String(form.title || '').trim()) return '請填寫標題。';
  if (form.speaker && SPEAKERS.indexOf(form.speaker) < 0) return '「說的人」請從選項裡選。';
  if (form.kind === '文字') return String(form.text || '').trim() ? '' : '請填寫文字內容。';
  var hasFile = form.file && form.file.data, link = String(form.link || '').trim();
  if (form.kind === '影片') {
    if (!link) return '請貼上影片連結（YouTube 或雲端硬碟）。';
  } else if (!hasFile && !link) return '請選擇檔案，或貼上檔案連結。';
  if (link && !/^https:\/\//i.test(link) && !/^assets\//.test(link)) return '連結請以 https:// 開頭。';
  return '';
}

function findProblems(events, media) {
  var problems = [], ids = {}, turning = {};
  events.forEach(function (e) {
    var where = '「事件」第 ' + e._row + ' 列：';
    if (!/^[\w-]+$/.test(e['編號'] || '')) problems.push(where + '編號空白，或含有英文字母、數字、- 、_ 以外的字。');
    else if (ids[e['編號']]) problems.push(where + '編號 ' + e['編號'] + ' 與第 ' + ids[e['編號']] + ' 列重複。');
    else ids[e['編號']] = e._row;
    if (TRACKS.indexOf(e['類型']) < 0) problems.push(where + '類型「' + (e['類型'] || '') + '」不在清單內。');
    if (!validDate(e['日期'] || '')) problems.push(where + '日期「' + (e['日期'] || '') + '」格式不對（例：1984-12-17、1984-12、1984）。');
    if (!e['標題']) problems.push(where + '沒有標題。');
    if (/^(是|TRUE)$/i.test(e['轉折點'] || '') && e['顯示'] !== '否') {
      var decade = String(e['日期'] || '').slice(0, 3) + '0';
      (turning[decade] = turning[decade] || []).push('第 ' + e._row + ' 列「' + (e['標題'] || '') + '」');
    }
    if (/[\/\\:]/.test(String(e['圖片'] || '').replace(/^images\//, ''))) problems.push(where + '「圖片」要填 images 資料夾裡的檔名，不是連結。');
  });
  Object.keys(turning).forEach(function (d) {
    if (turning[d].length > 1) problems.push(d + ' 年代填了 ' + turning[d].length + ' 件轉折點，只有第一件會變成大卡片：' + turning[d].join('、') + '。');
  });
  media.forEach(function (m) {
    var where = '「附件」第 ' + m._row + ' 列：';
    if (KINDS.indexOf(m['種類']) < 0) problems.push(where + '種類「' + (m['種類'] || '') + '」不在清單內。');
    var wanted = String(m['事件編號'] || '').split(/[,，、;；\s]+/).filter(String);
    if (!wanted.length) problems.push(where + '沒有填事件編號。');
    wanted.forEach(function (id) { if (!ids[id]) problems.push(where + '找不到事件 ' + id + '。'); });
    if (m['說的人'] && SPEAKERS.indexOf(m['說的人']) < 0) problems.push(where + '說的人「' + m['說的人'] + '」不在清單內。');
    if (m['種類'] === '文字') { if (!m['內文']) problems.push(where + '文字附件沒有內文。'); }
    else if (!m['連結']) problems.push(where + '沒有連結。');
  });
  return problems;
}

/* ---------- 表單用 ---------- */

function getSheet_(name) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) throw new Error('找不到「' + name + '」分頁。請先執行選單「年表 → 初次設定」。');
  return sheet;
}

function readObjects_(name) {
  var values = getSheet_(name).getDataRange().getDisplayValues();
  return values.length ? rowsToObjects(values) : [];
}

function ensureHeaders_(sheet, wanted) {
  var last = Math.max(sheet.getLastColumn(), 1);
  var headers = sheet.getRange(1, 1, 1, last).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
  wanted.forEach(function (h) {
    if (headers.indexOf(h) >= 0) return;
    var col = headers.length === 1 && !headers[0] ? 1 : headers.length + 1;
    if (col > sheet.getMaxColumns()) sheet.insertColumnAfter(sheet.getMaxColumns());
    sheet.getRange(1, col).setNumberFormat('@').setValue(h).setFontWeight('bold').setBackground('#efe9dd');
    if (col === 1) headers[0] = h; else headers.push(h);
  });
  return headers;
}

function getFormData() {
  var events = readObjects_(EVENT_SHEET).filter(function (e) { return e['編號'] && e['標題']; });
  events.sort(function (a, b) { return String(a['日期']).localeCompare(String(b['日期'])); });
  return {
    events: events.map(function (e) { return {id: e['編號'], label: eventLabel(e), hidden: e['顯示'] === '否'}; }),
    kinds: KINDS,
    speakers: SPEAKERS,
    tracks: TRACKS,
    ready: !!PropertiesService.getScriptProperties().getProperty('passcode'),
    maxBytes: MAX_UPLOAD_BYTES
  };
}

function getFolder_(kind) {
  var props = PropertiesService.getDocumentProperties(), root = null, id = props.getProperty('folderId');
  if (id) { try { root = DriveApp.getFolderById(id); if (root.isTrashed()) root = null; } catch (e) { root = null; } }
  if (!root) {
    root = DriveApp.createFolder(FOLDER_NAME);
    props.setProperty('folderId', root.getId());
    try { root.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  }
  var name = SUBFOLDERS[kind];
  if (!name) return root;
  var found = root.getFoldersByName(name);
  return found.hasNext() ? found.next() : root.createFolder(name);
}

function addEvent(form) {
  checkPasscode_(form && form.passcode);
  var problem = validateEvent(form);
  if (problem) throw new Error(problem);
  var lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    var sheet = getSheet_(EVENT_SHEET), headers = ensureHeaders_(sheet, EVENT_HEADERS);
    var id = nextEventId(readObjects_(EVENT_SHEET).map(function (e) { return e['編號']; }));
    var parts = String(form.date).trim().split(/[-\/.]/);
    var title = String(form.title).trim();
    var row = buildRow(headers, {
      '編號': id, '顯示': '是', '類型': form.track, '日期': String(form.date).trim().replace(/[\/.]/g, '-'),
      '日期精確度': parts.length === 3 ? '日' : parts.length === 2 ? '月' : '年',
      '標題': title, '完整說明': form.summary || '', '備註': form.memo || '', '易讀介紹': form.easy || '',
      '資料來源': form.source || '', '填寫人': form.author || ''
    });
    var at = sheet.getLastRow() + 1;
    sheet.getRange(at, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    return {id: id, row: at, label: eventLabel({'日期': form.date, '標題': title, '類型': form.track})};
  } finally {
    lock.releaseLock();
  }
}

function addAttachment(form) {
  checkPasscode_(form && form.passcode);
  var problem = validateAttachment(form);
  if (problem) throw new Error(problem);
  var lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    var sheet = getSheet_(MEDIA_SHEET);
    var headers = ensureHeaders_(sheet, MEDIA_HEADERS);
    var existing = readObjects_(MEDIA_SHEET);
    var id = nextAttachmentId(existing.map(function (m) { return m['編號']; }));
    var link = String(form.link || '').trim(), shared = true;
    if (form.kind !== '文字' && form.file && form.file.data) {
      var bytes = Utilities.base64Decode(form.file.data);
      if (bytes.length > MAX_UPLOAD_BYTES) throw new Error('檔案超過 30MB。請先自行上傳到雲端硬碟，再把分享連結貼到「連結」。');
      var name = id + '_' + String(form.file.name || '檔案').replace(/[\\\/:*?"<>|]/g, '_');
      var file = getFolder_(form.kind).createFile(Utilities.newBlob(bytes, form.file.type || 'application/octet-stream', name));
      try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { shared = false; }
      link = file.getUrl();
    }
    var row = buildRow(headers, {
      '編號': id, '顯示': '是', '事件編號': form.eventId, '種類': form.kind, '標題': String(form.title).trim(),
      '連結': form.kind === '文字' ? '' : link, '圖說': form.caption || '', '替代文字': form.alt || '',
      '內文': form.text || '', '逐字稿': form.transcript || '', '來源與授權': form.credit || '', '填寫人': form.author || '', '說的人': form.speaker || '',
      '新增時間': Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm')
    });
    var at = sheet.getLastRow() + 1;
    sheet.getRange(at, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    return {id: id, row: at, shared: shared};
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Google 問卷 ---------- */

var Q = {event: '事件', kind: '種類', title: '標題', file: '檔案', link: '連結', text: '文字內容', caption: '圖說',
  alt: '替代文字', transcript: '逐字稿', credit: '來源與授權', author: '填寫人', speaker: '說的人',
  length: '長度', consent: '同意公開'};
var CONSENT = '我確認：照片、錄音、影片裡的人，或他們的家人、監護人，已經同意公開。沒有拍到或錄到人的，我確認可以公開使用。';

// 問卷的事件選項，結尾帶編號，例如「1990｜福利法改稱智能障礙者（法規與鑑定）〔l3〕」。
function questionnaireChoice(row) { return eventLabel(row) + '〔' + row['編號'] + '〕'; }
function eventIdFromChoice(choice) {
  var m = String(choice == null ? '' : choice).match(/〔([\w-]+)〕\s*$/);
  return m ? m[1] : '';
}
function driveIdsFromAnswer(answer) {
  var ids = [];
  String(answer == null ? '' : answer).split(/[,\s]+/).forEach(function (part) {
    var m = part.match(/[?&]id=([\w-]{10,})/) || part.match(/\/d\/([\w-]{10,})/);
    if (m && ids.indexOf(m[1]) < 0) ids.push(m[1]);
  });
  return ids;
}

// 把一筆問卷回應轉成「附件」分頁的資料列（不含編號）。一次上傳多個檔案就產生多列。
// namedValues: {題目: [答案]}，題目只要以對應的名稱開頭即可（方便在問卷上加說明文字）。
function recordsFromResponse(namedValues) {
  var keys = Object.keys(namedValues || {});
  function get(name) {
    var key = keys.filter(function (k) { return k.trim() === name; })[0] || keys.filter(function (k) { return k.trim().indexOf(name) === 0; })[0];
    var value = key == null ? '' : namedValues[key];
    return String(Array.isArray(value) ? value.join(', ') : value == null ? '' : value).trim();
  }
  var kind = get(Q.kind), title = get(Q.title), link = get(Q.link), files = driveIdsFromAnswer(get(Q.file));
  // 先不公開。你看過以後，在「附件」分頁把「顯示」改成「是」，網站才會出現。
  var length = (kind === '錄音' || kind === '影片') && files.length < 2 ? get(Q.length) : '';
  var base = {
    '顯示': '否', '長度': length, '事件編號': eventIdFromChoice(get(Q.event)), '種類': kind, '圖說': get(Q.caption), '替代文字': get(Q.alt),
    '內文': get(Q.text), '逐字稿': get(Q.transcript), '來源與授權': get(Q.credit), '填寫人': get(Q.author),
    '說的人': SPEAKERS.indexOf(get(Q.speaker)) < 0 ? '' : get(Q.speaker)
  };
  function record(extra) { var o = {}; Object.keys(base).forEach(function (k) { o[k] = base[k]; }); Object.keys(extra).forEach(function (k) { o[k] = extra[k]; }); return o; }
  if (kind === '文字') return [record({'標題': title || '文字', '連結': ''})];
  if (!files.length) return [record({'標題': title || kind, '連結': link})];
  return files.map(function (id, i) {
    return record({'標題': (title || kind) + (files.length > 1 ? '（' + (i + 1) + '）' : ''), '連結': 'https://drive.google.com/file/d/' + id + '/view', _fileId: id});
  });
}

function questionnaire_() {
  var id = PropertiesService.getDocumentProperties().getProperty('questionnaireId');
  if (!id) return null;
  try { return FormApp.openById(id); } catch (e) { return null; }
}

function eventChoices_() {
  var events = readObjects_(EVENT_SHEET).filter(function (e) { return e['編號'] && e['標題'] && e['顯示'] !== '否'; });
  events.sort(function (a, b) { return String(a['日期']).localeCompare(String(b['日期'])); });
  return events.map(questionnaireChoice);
}

function syncQuestionnaireEvents_(form) {
  var choices = eventChoices_();
  if (!choices.length) return 0;
  var items = form.getItems(FormApp.ItemType.LIST).filter(function (item) { return item.getTitle().trim().indexOf(Q.event) === 0; });
  if (!items.length) throw new Error('問卷裡找不到「事件」下拉題。');
  items[0].asListItem().setChoiceValues(choices);
  return choices.length;
}

function createQuestionnaire() {
  var ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActiveSpreadsheet();
  getSheet_(EVENT_SHEET); getSheet_(MEDIA_SHEET);
  if (questionnaire_()) {
    var again = ui.alert('已經有一份問卷', '要再建立一份新的嗎？舊問卷不會被刪除，但之後只有新問卷的回應會寫入「附件」。', ui.ButtonSet.YES_NO);
    if (again !== ui.Button.YES) return;
  }
  var form = FormApp.create('年表：提供展出內容');
  form.addListItem().setTitle(Q.event).setHelpText('這份內容屬於哪一件事件？').setChoiceValues(eventChoices_().length ? eventChoices_() : ['（尚無事件）']).setRequired(true);
  form.addMultipleChoiceItem().setTitle(Q.kind).setChoiceValues(KINDS).setRequired(true);
  form.addMultipleChoiceItem().setTitle(Q.speaker).setHelpText('訪談的錄音、影片或文字才要選。其他內容請留空。').setChoiceValues(SPEAKERS);
  form.addTextItem().setTitle(Q.title).setHelpText('例：家長會理事長口述訪談').setRequired(true);
  form.addTextItem().setTitle(Q.link).setHelpText('影片請貼 YouTube 連結。照片、剪報、錄音請改用「檔案」上傳，這一題留空。');
  form.addParagraphTextItem().setTitle(Q.text).setHelpText('種類選「文字」時填寫；剪報也可以在這裡貼上內文。');
  form.addTextItem().setTitle(Q.caption).setHelpText('顯示在附件下方的說明，可不填。');
  form.addTextItem().setTitle(Q.alt).setHelpText('照片、剪報：描述畫面，給使用螢幕報讀軟體的讀者。可不填。');
  form.addParagraphTextItem().setTitle(Q.transcript).setHelpText('錄音、影片可填。一行一段，開頭寫時間，例如「1:20 這一段的內容」。');
  form.addTextItem().setTitle(Q.credit).setHelpText('例：王小明提供，已取得公開展示同意。可不填。');
  form.addTextItem().setTitle(Q.author);
  bringUpToDate_(form);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  PropertiesService.getDocumentProperties().setProperty('questionnaireId', form.getId());

  installTriggers_(ss);

  ui.alert('問卷已建立，還差一步',
    'Google 不允許程式自動加入「檔案上傳」題，請手動加一次：\n\n' +
    '1. 開啟下面的編輯網址\n2. 在「標題」這一題後面按「＋」新增題目\n3. 題目名稱輸入：檔案\n4. 題型選「檔案上傳」，按「繼續」\n5. 檔案大小上限建議選 100 MB 或 1 GB\n\n' +
    '編輯網址：\n' + form.getEditUrl() + '\n\n完成後用「年表 → 問卷網址」取得要分享給填寫者的網址。', ui.ButtonSet.OK);
}

function findItem_(form, name) {
  return form.getItems().filter(function (item) { return item.getTitle().trim().indexOf(name) === 0; })[0] || null;
}

// 補上新版的題目和說明。已經有的題目、「檔案」上傳題和問卷網址都不變；重複執行也不會多出題目。
function bringUpToDate_(form) {
  var added = [];
  form.setDescription('請選擇事件與種類，再上傳檔案或填寫內容。送出後會先由管理年表的人看過，才會公開在網站上。\n' +
    '照片、剪報、錄音：請用「檔案」上傳。影片：請先上傳到 YouTube，再把連結貼在「連結」。文字：請填在「文字內容」。');
  form.setConfirmationMessage('謝謝你。我們看過以後，才會放到網站上。');
  if (!findItem_(form, Q.length)) {
    var length = form.addTextItem().setTitle(Q.length).setHelpText('錄音、影片才要填。例：1:05（1 分 5 秒）。')
      .setValidation(FormApp.createTextValidation().setHelpText('請寫成 1:05 這樣。').requireTextMatchesPattern('^\\d{1,2}(:\\d{2}){1,2}$').build());
    var transcript = findItem_(form, Q.transcript);
    if (transcript) form.moveItem(length.getIndex(), transcript.getIndex());
    added.push(Q.length);
  }
  var author = findItem_(form, Q.author);
  if (author) author.setHelpText('可不填。這個名字會存在公開的試算表裡，不想公開請留空。');
  if (!findItem_(form, Q.consent)) {
    form.addCheckboxItem().setTitle(Q.consent).setChoiceValues([CONSENT]).setRequired(true);
    added.push(Q.consent);
  }
  return added;
}

function installTriggers_(ss) {
  var names = ['onQuestionnaireSubmit', 'onReviewEdit'];
  ScriptApp.getProjectTriggers().forEach(function (t) { if (names.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('onQuestionnaireSubmit').forSpreadsheet(ss).onFormSubmit().create();
  ScriptApp.newTrigger('onReviewEdit').forSpreadsheet(ss).onEdit().create();
}

function upgradeQuestionnaire() {
  var ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActiveSpreadsheet(), form = questionnaire_();
  if (!form) { ui.alert('找不到問卷。請先用「年表 → 建立 Google 問卷」。'); return; }
  ensureHeaders_(getSheet_(EVENT_SHEET), EVENT_HEADERS);
  var media = getSheet_(MEDIA_SHEET);
  ensureHeaders_(media, MEDIA_HEADERS);
  dropdown_(media, '顯示', ['是', '否']); dropdown_(media, '說的人', SPEAKERS);
  var added = bringUpToDate_(form), count = syncQuestionnaireEvents_(form);
  installTriggers_(ss);
  ui.alert('問卷已更新',
    (added.length ? '加了這些題目：' + added.join('、') + '。' : '題目已經是新版。') + '\n事件清單有 ' + count + ' 件。試算表缺的欄位也補好了。\n\n' +
    '從現在開始，別人送出的內容會先是「否」，不會公開。你看過以後，在「附件」分頁把「顯示」改成「是」，網站才會出現。' +
    (form.getItems(FormApp.ItemType.FILE_UPLOAD).length ? '' : '\n\n注意：問卷裡還沒有「檔案」上傳題，請手動加上。'), ui.ButtonSet.OK);
}

function refreshQuestionnaireEvents() {
  var ui = SpreadsheetApp.getUi(), form = questionnaire_();
  if (!form) { ui.alert('還沒有問卷。請先用「年表 → 建立 Google 問卷」。'); return; }
  ui.alert('問卷的事件清單已更新，共 ' + syncQuestionnaireEvents_(form) + ' 件。');
}

function showQuestionnaireUrl() {
  var ui = SpreadsheetApp.getUi(), form = questionnaire_();
  if (!form) { ui.alert('還沒有問卷。請先用「年表 → 建立 Google 問卷」。'); return; }
  var hasFile = form.getItems(FormApp.ItemType.FILE_UPLOAD).length > 0;
  ui.alert('問卷網址',
    '分享給填寫者：\n' + form.getPublishedUrl() + '\n\n編輯問卷：\n' + form.getEditUrl() +
    (hasFile ? '' : '\n\n注意：問卷裡還沒有「檔案」上傳題，填寫者無法上傳照片與錄音。'), ui.ButtonSet.OK);
}

// 有人送出問卷時自動執行：把回應寫進「附件」分頁。「顯示」是「否」，上傳的檔案也還是私人的。
function onQuestionnaireSubmit(e) {
  if (!e || !e.namedValues) return;
  var records = recordsFromResponse(e.namedValues);
  var lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    var sheet = getSheet_(MEDIA_SHEET), headers = ensureHeaders_(sheet, MEDIA_HEADERS);
    var ids = readObjects_(MEDIA_SHEET).map(function (m) { return m['編號']; });
    var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
    records.forEach(function (record) {
      if (record._fileId) {
        PropertiesService.getDocumentProperties().setProperty('waiting:' + record._fileId, '1');
      }
      record['編號'] = nextAttachmentId(ids); ids.push(record['編號']);
      record['新增時間'] = stamp;
      var row = buildRow(headers, record), at = sheet.getLastRow() + 1;
      sheet.getRange(at, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    });
  } finally {
    lock.releaseLock();
  }
  try { var form = questionnaire_(); if (form) syncQuestionnaireEvents_(form); } catch (err) {}
}

// 「附件」分頁的「顯示」改成「是」時自動執行：把那一列從問卷上傳的檔案設成公開檢視。
// 只處理問卷收到的檔案，不會動到雲端硬碟裡的其他檔案。
function onReviewEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== MEDIA_SHEET) return;
  var props = PropertiesService.getDocumentProperties(), first = e.range.getRow(), last = first + e.range.getNumRows() - 1, failed = [];
  readObjects_(MEDIA_SHEET).forEach(function (m) {
    if (m._row < first || m._row > last || m['顯示'] !== '是') return;
    driveIdsFromAnswer(m['連結']).forEach(function (id) {
      if (!props.getProperty('waiting:' + id)) return;
      try {
        DriveApp.getFileById(id).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        props.deleteProperty('waiting:' + id);
      } catch (err) { failed.push(m['編號']); }
    });
  });
  if (failed.length) SpreadsheetApp.getActiveSpreadsheet().toast('這幾件的檔案沒辦法自動公開，請到雲端硬碟手動分享：' + failed.join('、'), '年表', 20);
}

/* ---------- 檢查資料 ---------- */

function checkData() {
  var media = readObjects_(MEDIA_SHEET), problems = findProblems(readObjects_(EVENT_SHEET), media);
  var waiting = media.filter(function (m) { return m['顯示'] === '否'; }).length;
  if (waiting) problems.unshift('「附件」有 ' + waiting + ' 件的「顯示」是「否」，還沒有公開。');
  var ui = SpreadsheetApp.getUi();
  if (!problems.length) { ui.alert('檢查資料', '沒有發現問題。', ui.ButtonSet.OK); return; }
  var shown = problems.slice(0, 30).join('\n');
  if (problems.length > 30) shown += '\n…另有 ' + (problems.length - 30) + ' 項';
  ui.alert('發現 ' + problems.length + ' 項需要留意', shown, ui.ButtonSet.OK);
}

/* ---------- 初次設定 ---------- */

function prepareSheet_(ss, name, headers, widths) {
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  else ensureHeaders_(sheet, headers);
  sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns()).setNumberFormat('@').setVerticalAlignment('top');
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#efe9dd');
  sheet.setFrozenRows(1);
  widths.forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); });
  return sheet;
}

function dropdown_(sheet, header, values) {
  // 看試算表實際的標題列，欄位順序不同也不會放錯。
  var col = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0].map(function (h) { return String(h).trim(); }).indexOf(header) + 1;
  if (!col) return;
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(true).build();
  sheet.getRange(2, col, sheet.getMaxRows() - 1, 1).setDataValidation(rule);
}

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), ui = SpreadsheetApp.getUi();
  var events = prepareSheet_(ss, EVENT_SHEET, EVENT_HEADERS, [70, 50, 110, 100, 90, 220, 360, 220, 320, 180, 200, 80, 90]);
  if (events.getLastRow() <= 1 && SEED_EVENTS.length) {
    var rows = SEED_EVENTS.map(function (e) { return buildRow(EVENT_HEADERS, e); });
    events.getRange(2, 1, rows.length, EVENT_HEADERS.length).setValues(rows);
    events.getRange(2, 1, rows.length, EVENT_HEADERS.length).setWrap(true);
  }
  dropdown_(events, '顯示', ['是', '否']);
  dropdown_(events, '類型', TRACKS);
  dropdown_(events, '轉折點', ['是']);
  dropdown_(events, '日期精確度', PRECISIONS);

  var media = prepareSheet_(ss, MEDIA_SHEET, MEDIA_HEADERS, [70, 50, 90, 70, 200, 260, 240, 200, 320, 320, 180, 90, 130, 110, 70, 180, 200]);
  dropdown_(media, '顯示', ['是', '否']);
  dropdown_(media, '種類', KINDS);
  dropdown_(media, '說的人', SPEAKERS);

  var blank = ss.getSheetByName('工作表1') || ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 2) ss.deleteSheet(blank);

  var folder = getFolder_('');
  var answer = ui.alert('公開檢視',
    '網站要能讀到這份試算表，必須把它設成「知道連結的任何人都可以檢視」。\n\n要現在設定嗎？（之後也可以從右上角「共用」自行調整）',
    ui.ButtonSet.YES_NO);
  var note = '';
  if (answer === ui.Button.YES) {
    try { DriveApp.getFileById(ss.getId()).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); note = '\n已設為公開檢視。'; }
    catch (e) { note = '\n無法自動設定公開檢視（可能是機構帳號的限制），請從「共用」手動設定。'; }
  }
  ui.alert('設定完成',
    '「事件」「附件」兩個分頁已就緒。' + note +
    '\n檔案會存到雲端硬碟資料夾「' + folder.getName() + '」。' +
    '\n\n接下來：用「年表 → 建立 Google 問卷」做一份問卷，把問卷網址交給要上傳的人。' +
    '\n\n請把這份試算表的網址提供給網站維護者：\n' + ss.getUrl(),
    ui.ButtonSet.OK);
}
