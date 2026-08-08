import React, { useState } from 'react';
import { X, MessageSquare, ChevronRight } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentDotori: number;
  onSendMessage?: () => void; // 쪽지 보내기 연결용 (선택)
}

const AMOUNTS = [
  { dotori: 10, krw: 1000 },
  { dotori: 30, krw: 3000 },
  { dotori: 50, krw: 5000 },
  { dotori: 100, krw: 10000 },
];

export default function DotoriRechargeModal({ isOpen, onClose, currentDotori, onSendMessage }: Props) {
  const [selectedAmount, setSelectedAmount] = useState(AMOUNTS[0]);
  const [step, setStep] = useState<'select' | 'qr'>('select');

  if (!isOpen) return null;

  const handleClose = () => {
    setStep('select');
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[200]">
      <div className="bg-white w-[340px] rounded shadow-xl overflow-hidden border border-gray-300">
        {/* 헤더 */}
        <div className="bg-[#ff6600] px-4 py-2.5 flex justify-between items-center text-white">
          <span className="font-bold text-[13px]">🌰 도토리 충전소</span>
          <button onClick={handleClose} className="hover:text-orange-200 transition-colors">
            <X size={16} />
          </button>
        </div>

        {step === 'select' ? (
          <>
            {/* 현재 잔액 */}
            <div className="bg-orange-50 px-4 py-2.5 border-b border-orange-100 flex justify-between items-center">
              <span className="text-[12px] text-gray-600">현재 보유 도토리</span>
              <span className="font-bold text-[#ff6600] text-[14px]">🌰 {currentDotori}개</span>
            </div>

            {/* 충전 금액 선택 */}
            <div className="p-4">
              <p className="text-[11px] text-gray-500 mb-3 font-bold">충전할 금액을 선택하세요</p>
              <div className="grid grid-cols-2 gap-2 mb-4">
                {AMOUNTS.map(amt => (
                  <button
                    key={amt.dotori}
                    onClick={() => setSelectedAmount(amt)}
                    className={`border-2 py-3 rounded flex flex-col items-center gap-0.5 transition-all ${
                      selectedAmount.dotori === amt.dotori
                        ? 'border-[#ff6600] bg-orange-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-1 font-bold text-[#ff6600]">
                      <span className="text-[13px]">🌰</span>
                      <span className="text-[14px]">{amt.dotori}개</span>
                    </div>
                    <span className="text-[11px] text-gray-400">{amt.krw.toLocaleString()}원</span>
                  </button>
                ))}
              </div>

              {/* 안내 */}
              <div className="bg-yellow-50 border border-yellow-200 rounded p-3 text-[11px] text-gray-600 mb-4 leading-relaxed">
                <p className="font-bold text-yellow-700 mb-1">📌 충전 방법</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>아래 [카카오페이 QR 확인] 버튼을 눌러 QR을 스캔해주세요.</li>
                  <li><span className="font-bold text-[#ff6600]">🌰 {selectedAmount.dotori}개 → {selectedAmount.krw.toLocaleString()}원</span>을 송금해주세요.</li>
                  <li>관리자에게 쪽지로 입금 완료를 알려주세요.</li>
                  <li>확인 후 도토리가 지급됩니다. (최대 24시간)</li>
                </ol>
              </div>

              <button
                onClick={() => setStep('qr')}
                className="w-full bg-[#ff6600] text-white font-bold py-2.5 rounded flex items-center justify-center gap-2 hover:bg-[#e55000] transition-colors"
              >
                카카오페이 QR 확인 <ChevronRight size={15} />
              </button>
            </div>
          </>
        ) : (
          <>
            {/* QR 단계 */}
            <div className="bg-orange-50 px-4 py-2.5 border-b border-orange-100 text-center">
              <span className="text-[12px] font-bold text-[#ff6600]">
                🌰 {selectedAmount.dotori}개 → {selectedAmount.krw.toLocaleString()}원 송금
              </span>
            </div>
            <div className="p-4 flex flex-col items-center">
              {/* QR 코드 자리 */}
              <div className="w-[200px] h-[200px] border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center bg-gray-50 mb-3">
                {/* ✅ QR 이미지 준비 후 아래 주석을 해제하세요 */}
                {/* <img src="/kakaopay-qr.png" alt="카카오페이 QR" className="w-full h-full object-contain p-2" /> */}
                <span className="text-3xl mb-2">📱</span>
                <p className="text-[10px] text-gray-400 text-center px-2">
                  QR 코드 준비 중<br/>
                  <span className="text-[9px]">(public/kakaopay-qr.png 추가 후 활성화)</span>
                </p>
              </div>

              <p className="text-[11px] text-gray-500 mb-1">카카오페이로 스캔 후 정확한 금액을 송금해주세요.</p>
              <p className="text-[12px] font-bold text-[#ff6600] mb-4">
                {selectedAmount.krw.toLocaleString()}원
              </p>

              {/* 쪽지 보내기 */}
              <button
                onClick={() => {
                  handleClose();
                  onSendMessage?.();
                }}
                className="w-full bg-[#3c1e1e] text-[#f9e000] font-bold py-2.5 rounded flex items-center justify-center gap-2 hover:brightness-110 transition-all mb-2"
              >
                <MessageSquare size={14} /> 관리자에게 입금 완료 쪽지 보내기
              </button>
              <button onClick={() => setStep('select')} className="text-[11px] text-gray-400 hover:underline">
                ← 금액 다시 선택
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
