-- Local only. Run with psql -v course_id=<MAIN_COURSE_UUID> -f scripts/seed-local-course-placement.sql
-- Original diagnostic questions; not an official DGNL paper or a score conversion.
-- Safe to re-run: refuses to change a quiz that already exists.
BEGIN;
SELECT set_config('hocluc.seed_course_id', :'course_id', true);
DO $seed$
DECLARE
  target_course UUID := current_setting('hocluc.seed_course_id')::uuid;
  quiz UUID := md5(target_course::text || ':local-placement-30-v1')::uuid;
  row JSONB;
  question UUID;
  subject UUID;
  pos INTEGER := 0;
  choice INTEGER;
  questions JSONB := $data$[
    {"subject":"Tiếng Việt","text":"Trong câu ‘Dù trời mưa, Lan vẫn đến thư viện’, quan hệ giữa hai vế là gì?","options":["Nguyên nhân – kết quả","Nhượng bộ – tương phản","Điều kiện – kết quả","Tăng tiến"],"answer":2,"explanation":"Cặp ‘dù… vẫn…’ diễn đạt việc xảy ra trái với trở ngại được nêu, thể hiện quan hệ nhượng bộ – tương phản."},
    {"subject":"Tiếng Việt","text":"Đọc đoạn: ‘Trí nhớ giúp ta lưu giữ kiến thức. Tuy nhiên, chỉ ghi nhớ mà không hiểu thì khó vận dụng vào tình huống mới.’ Nhận định nào phù hợp nhất?","options":["Ghi nhớ là đủ để giải quyết mọi vấn đề","Không cần ghi nhớ khi học","Cần kết hợp ghi nhớ với hiểu để vận dụng","Hiểu và ghi nhớ luôn loại trừ nhau"],"answer":3,"explanation":"Đoạn văn thừa nhận vai trò của ghi nhớ nhưng nhấn mạnh phải hiểu mới vận dụng được kiến thức."},
    {"subject":"Tiếng Việt","text":"Từ nào viết đúng chính tả?","options":["Trau chuốt","Trau truốt","Chau chuốt","Chau truốt"],"answer":1,"explanation":"‘Trau chuốt’ là cách viết đúng, chỉ việc sửa sang, chăm chút cho đẹp hoặc hoàn thiện."},
    {"subject":"Tiếng Việt","text":"Trong câu ‘Những giọt sương long lanh như những hạt ngọc’, biện pháp tu từ chính là gì?","options":["Nhân hóa","Hoán dụ","Nói quá","So sánh"],"answer":4,"explanation":"Từ ‘như’ nối giọt sương với hạt ngọc dựa trên nét tương đồng về vẻ sáng đẹp: phép so sánh."},
    {"subject":"Tiếng Việt","text":"Đọc: ‘Nhóm A giảm lượng rác nhựa bằng cách mang bình nước cá nhân. Sau một tháng, số chai nhựa dùng một lần giảm rõ rệt.’ Thông tin nào được nêu trực tiếp?","options":["Mọi loại rác của nhóm đều biến mất","Số chai nhựa dùng một lần giảm","Nhóm A ngừng uống nước","Biện pháp này phù hợp với mọi nơi mà không cần điều chỉnh"],"answer":2,"explanation":"Đoạn văn nêu trực tiếp sự giảm số chai nhựa dùng một lần, không khẳng định các suy diễn còn lại."},
    {"subject":"Tiếng Việt","text":"Câu nào dùng từ phù hợp trong văn bản thông báo của nhà trường?","options":["Học sinh phải chấp nhận nội quy khi đến lớp","Học sinh phải chấp vá nội quy khi đến lớp","Học sinh phải chấp hành nội quy khi đến lớp","Học sinh phải chấp bút nội quy khi đến lớp"],"answer":3,"explanation":"‘Chấp hành’ có nghĩa là thực hiện đúng quy định, phù hợp với tân ngữ ‘nội quy’."},
    {"subject":"Tiếng Anh","text":"Choose the correct answer: She ___ English every evening.","options":["studies","study","studying","have studied"],"answer":1,"explanation":"‘Every evening’ diễn tả thói quen. Hiện tại đơn với chủ ngữ ngôi thứ ba số ít ‘she’ dùng ‘studies’."},
    {"subject":"Tiếng Anh","text":"Choose the correct answer: If it rains tomorrow, we ___ at home.","options":["stayed","would stay","had stayed","will stay"],"answer":4,"explanation":"Điều kiện loại 1: If + hiện tại đơn, mệnh đề chính dùng will + động từ nguyên mẫu."},
    {"subject":"Tiếng Anh","text":"Choose the word closest in meaning to ‘purchase’ in ‘You can purchase tickets online.’","options":["sell","buy","borrow","return"],"answer":2,"explanation":"‘Purchase’ có nghĩa là mua; từ gần nghĩa là ‘buy’."},
    {"subject":"Tiếng Anh","text":"Read: ‘Mai usually cycles to school. Today her bicycle is broken, so she takes the bus.’ Why does Mai take the bus today?","options":["She dislikes cycling","Her school is closed","Her bicycle is broken","The bus is always free"],"answer":3,"explanation":"Đoạn văn nêu rõ xe đạp bị hỏng nên hôm nay Mai đi xe buýt."},
    {"subject":"Tiếng Anh","text":"Choose the correct answer: This is the book ___ I borrowed from the library.","options":["which","who","where","whose"],"answer":1,"explanation":"Đại từ quan hệ ‘which’ thay cho vật ‘the book’ và làm tân ngữ của ‘borrowed’."},
    {"subject":"Tiếng Anh","text":"Choose the correct answer: We have lived here ___ 2020.","options":["for","during","until","since"],"answer":4,"explanation":"‘Since’ đi với mốc bắt đầu 2020. ‘For’ đi với một khoảng thời gian."},
    {"subject":"Toán học","text":"Nghiệm của phương trình 3x − 5 = 16 là bao nhiêu?","options":["5","7","9","11"],"answer":2,"explanation":"3x = 16 + 5 = 21 nên x = 7."},
    {"subject":"Toán học","text":"Một sản phẩm giá 400.000 đồng được giảm 15%. Giá sau giảm là bao nhiêu?","options":["340.000 đồng","360.000 đồng","385.000 đồng","460.000 đồng"],"answer":1,"explanation":"Tiền giảm là 400.000 × 15% = 60.000 đồng; còn 340.000 đồng."},
    {"subject":"Toán học","text":"Chọn ngẫu nhiên một số nguyên từ 1 đến 10, mỗi số có khả năng như nhau. Xác suất chọn được số nguyên tố là bao nhiêu?","options":["1/5","1/2","3/5","2/5"],"answer":4,"explanation":"Có bốn số nguyên tố là 2, 3, 5, 7. Xác suất là 4/10 = 2/5; số 1 không phải số nguyên tố."},
    {"subject":"Toán học","text":"Đạo hàm của hàm số y = x² − 4x + 1 tại x = 3 là bao nhiêu?","options":["−2","0","2","6"],"answer":3,"explanation":"y′ = 2x − 4, thay x = 3 được y′(3) = 2."},
    {"subject":"Toán học","text":"Cấp số cộng có số hạng đầu 2 và công sai 3. Số hạng thứ 6 bằng bao nhiêu?","options":["14","17","18","20"],"answer":2,"explanation":"u6 = u1 + (6 − 1)d = 2 + 5 × 3 = 17."},
    {"subject":"Toán học","text":"Các nghiệm của phương trình x² − 5x + 6 = 0 là gì?","options":["2 và 3","−2 và −3","1 và 6","−1 và −6"],"answer":1,"explanation":"x² − 5x + 6 = (x − 2)(x − 3), nên x = 2 hoặc x = 3."},
    {"subject":"Logic, phân tích số liệu","text":"Mọi thành viên nhóm A đều đã nộp bài. Minh là thành viên nhóm A. Kết luận nào chắc chắn đúng?","options":["Mọi người nộp bài đều thuộc nhóm A","Minh có điểm cao nhất","Minh đã nộp bài","Minh là trưởng nhóm A"],"answer":3,"explanation":"Áp dụng mệnh đề chung cho thành viên Minh suy ra Minh đã nộp bài. Các kết luận khác không có căn cứ."},
    {"subject":"Logic, phân tích số liệu","text":"Doanh thu ba tháng lần lượt là 80, 100 và 120 triệu đồng. Doanh thu trung bình mỗi tháng là bao nhiêu?","options":["90 triệu đồng","100 triệu đồng","110 triệu đồng","120 triệu đồng"],"answer":2,"explanation":"Trung bình cộng là (80 + 100 + 120)/3 = 100 triệu đồng."},
    {"subject":"Logic, phân tích số liệu","text":"Ba bạn An, Bình, Chi xếp thành một hàng. An đứng trước Bình; Bình đứng trước Chi. Ai đứng giữa?","options":["An","Chi","Không xác định được","Bình"],"answer":4,"explanation":"Thứ tự buộc phải là An – Bình – Chi, nên Bình đứng giữa."},
    {"subject":"Logic, phân tích số liệu","text":"Một lớp có 40 học sinh. Có 24 bạn thích Toán, 18 bạn thích Anh, trong đó 10 bạn thích cả hai. Có bao nhiêu bạn thích ít nhất một trong hai môn?","options":["32","42","28","10"],"answer":1,"explanation":"Số bạn thuộc hợp hai nhóm là 24 + 18 − 10 = 32 để không đếm hai lần phần giao."},
    {"subject":"Logic, phân tích số liệu","text":"Số sách bán được tăng từ 200 lên 250 quyển. Tỉ lệ tăng so với ban đầu là bao nhiêu?","options":["20%","50%","25%","125%"],"answer":3,"explanation":"Mức tăng là 50 quyển; 50/200 × 100% = 25%."},
    {"subject":"Logic, phân tích số liệu","text":"Nếu một số chia hết cho 4 thì số đó là số chẵn. Số nguyên n là số lẻ. Kết luận nào chắc chắn đúng?","options":["n chia hết cho 4","n không chia hết cho 4","n chia hết cho 3","n là số nguyên tố"],"answer":2,"explanation":"Dùng mệnh đề phản đảo: nếu n không chẵn thì n không thể chia hết cho 4."},
    {"subject":"Suy luận khoa học","text":"Xe chuyển động đều với vận tốc 54 km/h trong 20 phút. Quãng đường xe đi được là bao nhiêu?","options":["27 km","108 km","9 km","18 km"],"answer":4,"explanation":"20 phút = 1/3 giờ. Quãng đường s = vt = 54 × 1/3 = 18 km."},
    {"subject":"Suy luận khoa học","text":"Một điện trở 6 Ω mắc vào hiệu điện thế 12 V. Cường độ dòng điện qua điện trở là bao nhiêu?","options":["2 A","0,5 A","18 A","72 A"],"answer":1,"explanation":"Theo định luật Ohm, I = U/R = 12/6 = 2 A."},
    {"subject":"Suy luận khoa học","text":"Hòa tan 0,20 mol NaCl để thu được 0,50 lít dung dịch. Nồng độ mol của dung dịch là bao nhiêu?","options":["0,10 mol/L","2,5 mol/L","0,40 mol/L","0,70 mol/L"],"answer":3,"explanation":"CM = n/V = 0,20/0,50 = 0,40 mol/L."},
    {"subject":"Suy luận khoa học","text":"Trong phản ứng 2H₂ + O₂ → 2H₂O, cho 3 mol H₂ phản ứng hoàn toàn với O₂ dư. Số mol H₂O tạo thành là bao nhiêu?","options":["1,5 mol","3 mol","6 mol","2 mol"],"answer":2,"explanation":"Tỉ lệ số mol H₂ : H₂O là 2 : 2 = 1 : 1, nên 3 mol H₂ tạo 3 mol H₂O."},
    {"subject":"Suy luận khoa học","text":"Lai hai cá thể có kiểu gen Aa × Aa. Với trội hoàn toàn và không có đột biến, xác suất con có kiểu gen aa là bao nhiêu?","options":["1/2","3/4","1","1/4"],"answer":4,"explanation":"Mỗi bên cho giao tử a với xác suất 1/2; aa có xác suất 1/2 × 1/2 = 1/4."},
    {"subject":"Suy luận khoa học","text":"Để kiểm tra ảnh hưởng của ánh sáng đến sinh trưởng cây, nhóm học sinh dùng cây cùng loài, cùng tuổi, cùng đất và lượng nước, chỉ thay đổi mức ánh sáng. Vì sao cần giữ các yếu tố khác giống nhau?","options":["Để hạn chế yếu tố gây nhiễu khi đánh giá tác động của ánh sáng","Để mọi cây chắc chắn cao bằng nhau","Để loại bỏ hoàn toàn sai số đo","Để không cần đo chiều cao cây"],"answer":1,"explanation":"Kiểm soát các yếu tố khác giúp quy sự khác biệt sinh trưởng cho biến ánh sáng hợp lý hơn, nhưng không loại bỏ hoàn toàn mọi sai số."}
  ]$data$::JSONB;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM courses WHERE id=target_course AND course_type='MAIN') THEN
    RAISE EXCEPTION 'Expected an existing MAIN course';
  END IF;
  IF EXISTS (SELECT 1 FROM quizzes WHERE id=quiz) THEN
    RAISE NOTICE 'Placement quiz already exists; no changes made';
    RETURN;
  END IF;
  IF jsonb_array_length(questions) <> 30 THEN RAISE EXCEPTION 'Expected 30 questions'; END IF;
  INSERT INTO quizzes(id,created_at,updated_at,course_id,type,status,title,description,duration_minutes,max_attempts,
    total_marks,passing_percentage,show_answers,shuffle_questions,negative_marking,page_count,practice_allowed,free_for_all)
  VALUES(quiz,now(),now(),target_course,'PLACEMENT','DRAFT','[LOCAL TEST] Đánh giá năng lực – 30 câu',
    '30 câu thuộc Tiếng Việt, Tiếng Anh, Toán học, Logic và phân tích số liệu, Suy luận khoa học. Thời gian 45 phút. Dùng để nhận diện môn cần củng cố và gợi ý lộ trình; không phải đề ĐGNL chính thức, không quy đổi thành điểm tuyển sinh.',
    45,5,30,60,true,false,false,0,false,true);
  FOR row IN SELECT value FROM jsonb_array_elements(questions) LOOP
    pos := pos + 1;
    SELECT id INTO STRICT subject FROM categories WHERE name=row->>'subject' AND parent_id IS NULL;
    IF jsonb_array_length(row->'options') <> 4 OR (row->>'answer')::INT NOT BETWEEN 1 AND 4 THEN
      RAISE EXCEPTION 'Invalid options at question %',pos;
    END IF;
    question := md5(quiz::TEXT || ':q:' || pos)::UUID;
    INSERT INTO quiz_questions(id,created_at,updated_at,quiz_id,category_id,question_text,question_type,marks,
      sequence,explanation,required,needs_review)
    VALUES(question,now(),now(),quiz,subject,row->>'text','SINGLE_CHOICE',1,pos,row->>'explanation',true,false);
    FOR choice IN 1..4 LOOP
      INSERT INTO quiz_options(id,created_at,updated_at,question_id,option_text,correct,sequence)
      VALUES(md5(question::TEXT || ':o:' || choice)::UUID,now(),now(),question,
        row->'options'->>(choice-1),choice=(row->>'answer')::INT,choice);
    END LOOP;
  END LOOP;
  -- Publish only once the complete paper has been validated in this transaction.
  IF (SELECT count(*) FROM quiz_questions WHERE quiz_id=quiz) <> 30 OR
     EXISTS (SELECT 1 FROM quiz_questions q JOIN quiz_options o ON o.question_id=q.id
       WHERE q.quiz_id=quiz GROUP BY q.id HAVING count(*)<>4 OR count(*) FILTER(WHERE o.correct)<>1) THEN
    RAISE EXCEPTION 'Incomplete paper';
  END IF;
  UPDATE quizzes SET status='PUBLISHED',published_at=now(),updated_at=now() WHERE id=quiz;
END $seed$;
COMMIT;
